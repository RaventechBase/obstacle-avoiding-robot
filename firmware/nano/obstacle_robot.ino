#include <SoftwareSerial.h>

// Nano RX (D12) <- ESP32 TX (GPIO17); Nano TX (D13) -> divider -> ESP32 RX (GPIO16).
SoftwareSerial espSerial(12, 13);

const uint8_t LEFT_SENSOR_PIN = 2;
const uint8_t FRONT_SENSOR_PIN = 3;
const uint8_t RIGHT_SENSOR_PIN = 4;

const uint8_t PWMA_PIN = 5;
const uint8_t PWMB_PIN = 6;
const uint8_t AIN1_PIN = 7;
const uint8_t AIN2_PIN = 8;
const uint8_t BIN1_PIN = 9;
const uint8_t BIN2_PIN = 10;
const uint8_t STBY_PIN = 11;

const uint8_t MOTOR_SPEED = 160;
const unsigned long SENSOR_INTERVAL_MS = 50;
const unsigned long TELEMETRY_INTERVAL_MS = 250;
const unsigned long TURN_DURATION_MS = 350;
const unsigned long REVERSE_DURATION_MS = 300;

struct Sensors {
  bool leftBlocked;
  bool frontBlocked;
  bool rightBlocked;
};

enum Action {
  FORWARD,
  TURN_LEFT,
  TURN_RIGHT,
  REVERSE
};

Sensors sensors;
bool autonomous = true;
bool preferLeft = true;
unsigned long maneuverUntil = 0;
unsigned long lastSensorRead = 0;
unsigned long lastTelemetry = 0;
const char *currentAction = "STOP";

bool isBlocked(uint8_t pin) {
  // Common digital IR obstacle modules pull their output LOW when triggered.
  return digitalRead(pin) == LOW;
}

Sensors readSensors() {
  Sensors current;
  current.leftBlocked = isBlocked(LEFT_SENSOR_PIN);
  current.frontBlocked = isBlocked(FRONT_SENSOR_PIN);
  current.rightBlocked = isBlocked(RIGHT_SENSOR_PIN);
  return current;
}

Action decideAction(const Sensors &current) {
  if (!current.frontBlocked) {
    return FORWARD;
  }
  if (current.leftBlocked && current.rightBlocked) {
    return REVERSE;
  }
  if (current.leftBlocked) {
    return TURN_RIGHT;
  }
  if (current.rightBlocked) {
    return TURN_LEFT;
  }

  const Action action = preferLeft ? TURN_LEFT : TURN_RIGHT;
  preferLeft = !preferLeft;
  return action;
}

void setMotor(uint8_t pwmPin, uint8_t firstPin, uint8_t secondPin, int speed) {
  digitalWrite(firstPin, speed >= 0 ? HIGH : LOW);
  digitalWrite(secondPin, speed >= 0 ? LOW : HIGH);
  analogWrite(pwmPin, abs(speed));
}

void stopMotors() {
  analogWrite(PWMA_PIN, 0);
  analogWrite(PWMB_PIN, 0);
  currentAction = "STOP";
}

void driveForward() {
  digitalWrite(STBY_PIN, HIGH);
  setMotor(PWMA_PIN, AIN1_PIN, AIN2_PIN, MOTOR_SPEED);
  setMotor(PWMB_PIN, BIN1_PIN, BIN2_PIN, MOTOR_SPEED);
  currentAction = "FORWARD";
}

void driveReverse() {
  digitalWrite(STBY_PIN, HIGH);
  setMotor(PWMA_PIN, AIN1_PIN, AIN2_PIN, -MOTOR_SPEED);
  setMotor(PWMB_PIN, BIN1_PIN, BIN2_PIN, -MOTOR_SPEED);
  currentAction = "REVERSE";
}

void pivotLeft() {
  digitalWrite(STBY_PIN, HIGH);
  setMotor(PWMA_PIN, AIN1_PIN, AIN2_PIN, -MOTOR_SPEED);
  setMotor(PWMB_PIN, BIN1_PIN, BIN2_PIN, MOTOR_SPEED);
  currentAction = "LEFT";
}

void pivotRight() {
  digitalWrite(STBY_PIN, HIGH);
  setMotor(PWMA_PIN, AIN1_PIN, AIN2_PIN, MOTOR_SPEED);
  setMotor(PWMB_PIN, BIN1_PIN, BIN2_PIN, -MOTOR_SPEED);
  currentAction = "RIGHT";
}

void handleCommand(const String &command) {
  if (command == "STOP") {
    autonomous = false;
    maneuverUntil = 0;
    stopMotors();
  } else if (command == "AUTO") {
    autonomous = true;
    maneuverUntil = 0;
  }
}

void readCommands() {
  static String command;
  while (espSerial.available() > 0) {
    const char character = static_cast<char>(espSerial.read());
    if (character == '\n') {
      command.trim();
      handleCommand(command);
      command = "";
    } else if (character != '\r' && command.length() < 12) {
      command += character;
    }
  }
}

void sendTelemetry(unsigned long now) {
  if (now - lastTelemetry < TELEMETRY_INTERVAL_MS) {
    return;
  }
  lastTelemetry = now;
  espSerial.print("S,");
  espSerial.print(sensors.leftBlocked ? 1 : 0);
  espSerial.print(',');
  espSerial.print(sensors.frontBlocked ? 1 : 0);
  espSerial.print(',');
  espSerial.print(sensors.rightBlocked ? 1 : 0);
  espSerial.print(',');
  espSerial.print(autonomous ? 1 : 0);
  espSerial.print(',');
  espSerial.println(currentAction);
}

void setup() {
  pinMode(LEFT_SENSOR_PIN, INPUT_PULLUP);
  pinMode(FRONT_SENSOR_PIN, INPUT_PULLUP);
  pinMode(RIGHT_SENSOR_PIN, INPUT_PULLUP);
  pinMode(PWMA_PIN, OUTPUT);
  pinMode(PWMB_PIN, OUTPUT);
  pinMode(AIN1_PIN, OUTPUT);
  pinMode(AIN2_PIN, OUTPUT);
  pinMode(BIN1_PIN, OUTPUT);
  pinMode(BIN2_PIN, OUTPUT);
  pinMode(STBY_PIN, OUTPUT);
  digitalWrite(STBY_PIN, HIGH);
  stopMotors();
  espSerial.begin(9600);
  sensors = readSensors();
}

void loop() {
  readCommands();

  const unsigned long now = millis();
  if (now - lastSensorRead >= SENSOR_INTERVAL_MS) {
    lastSensorRead = now;
    sensors = readSensors();

    if (!autonomous) {
      stopMotors();
    } else if (now >= maneuverUntil) {
      const Action action = decideAction(sensors);
      if (action == FORWARD) {
        maneuverUntil = 0;
        driveForward();
      } else if (action == REVERSE) {
        driveReverse();
        maneuverUntil = now + REVERSE_DURATION_MS;
      } else if (action == TURN_LEFT) {
        pivotLeft();
        maneuverUntil = now + TURN_DURATION_MS;
      } else {
        pivotRight();
        maneuverUntil = now + TURN_DURATION_MS;
      }
    }
  }

  sendTelemetry(now);
}
