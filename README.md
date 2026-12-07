# Obstacle Avoiding Robot

An autonomous three-sensor obstacle-avoiding robot, with an Arduino Nano handling real-time motion and an ESP32 providing a local Wi-Fi status/control page. The repository also includes a hardware-free browser simulator.
 
 [Open the obstacle-avoiding robot](https://raventechbase.github.io/obstacle-avoiding-robot/demo/).
 
## Hardware assumptions

- Arduino Nano ATmega328P (5 V logic) for sensors and motor control.
- ESP32 DevKit board for a local access point and telemetry page.
- TB6612FNG dual H-bridge driver, two brushed DC gear motors, and a motor battery matched to the motors.
- Three digital IR obstacle modules with active-LOW outputs (LOW means obstacle detected).
- A common ground between both boards, sensor modules, and motor driver.

The sketches target the Arduino IDE with the **Arduino AVR Boards** package for the Nano and **Arduino ESP32** by Espressif for the ESP32. The ESP32 gateway uses the built-in `WebServer` library. No extra libraries are required.

## Wiring

| Signal | Board pin | Connect to |
|---|---:|---|
| Left IR sensor output | Nano D2 | Left module OUT |
| Front IR sensor output | Nano D3 | Front module OUT |
| Right IR sensor output | Nano D4 | Right module OUT |
| Left motor PWM / direction | Nano D5 / D7 / D8 | TB6612 PWMA / AIN1 / AIN2 |
| Right motor PWM / direction | Nano D6 / D9 / D10 | TB6612 PWMB / BIN1 / BIN2 |
| Driver standby | Nano D11 | TB6612 STBY |
| UART receive from ESP32 | Nano D12 | ESP32 GPIO17 TX |
| UART transmit to ESP32 | Nano D13 | ESP32 GPIO16 RX **through a 5 V-to-3.3 V divider** |

Connect both sensor and motor power grounds to the Nano ground and ESP32 ground. Power the TB6612 logic from the Nano's regulated 5 V and motor VM from a separate motor supply. Do not power motors from the Nano or ESP32. Power the boards from their USB connectors while programming/testing, or from correctly rated regulated supplies; do not connect competing supplies to the same 5 V rail. Check the TB6612 and motor current ratings against stall current before connecting the motors.

The Nano TX-to-ESP32 RX divider is required: for example, put a **1 kΩ resistor from Nano D13 to the ESP32 GPIO16 junction** and a **2 kΩ resistor from that junction to ground** (about 3.3 V at the ESP32 input). ESP32 3.3 V TX is suitable for the Nano RX input and can connect directly to Nano D12. The two UART connections use `SoftwareSerial` on the Nano, leaving its USB serial pins free for uploads.

If a sensor's output polarity is opposite, adjust `isBlocked()` in the Nano sketch. If a motor runs backward for the requested direction, power down and swap that motor's two output wires. Calibrate each IR module's range/threshold using its onboard potentiometer.

## Firmware

1. Upload `firmware/nano/obstacle_robot.ino` to the Nano.
2. Upload `firmware/esp32/robot_gateway.ino` to the ESP32 DevKit using the Arduino IDE.
3. Join the ESP32 access point **Obstacle-Robot** (password **robot-demo**) and open `http://192.168.4.1/`.
4. Confirm the page receives telemetry, then lift the wheels clear of the surface for the first motor test.

The Nano starts in autonomous mode. It moves forward while the front sensor is clear, turns toward an open side when the front is blocked, alternates left/right if both sides are open, and reverses briefly if all three directions are blocked. The ESP32 page displays the sensor state and current motor action and can send `STOP` or `AUTO` commands. Loss of the ESP32 link does not stop Nano autonomy; use the motor power switch or disconnect the motor supply for a physical emergency stop. The access point is an unsecured-by-design local prototype interface protected only by its WPA2 passphrase; change the example password before deployment and do not treat it as a safety-rated controller.

## Virtual demo

Open `demo/index.html` directly in a modern browser; no server, dependencies, or hardware are needed. The green **S** marks the starting point and the gold **F** marks the finish. Each **Reset** generates a new perfect maze and a solution route. Start/Pause runs the robot through the maze, **Step** advances one move, and reaching F completes the run. The three virtual IR indicators and sensor highlights show nearby walls.

## Checks

Run the navigation decision tests with Node.js 18 or newer:

```sh
npm test
```

The tests cover the shared navigation decision rules. They do not compile the Arduino sketches; validate firmware compilation against the stated board packages and your specific board revisions before wiring powered motors.
