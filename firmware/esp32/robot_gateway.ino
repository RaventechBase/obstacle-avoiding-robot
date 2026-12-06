#include <WiFi.h>
#include <WebServer.h>
#include <stdio.h>

const int NANO_RX_PIN = 16;
const int NANO_TX_PIN = 17;
const char *AP_SSID = "Obstacle-Robot";
const char *AP_PASSWORD = "robot-demo";

HardwareSerial NanoSerial(2);
WebServer server(80);

int leftBlocked = 0;
int frontBlocked = 0;
int rightBlocked = 0;
bool autonomous = false;
String action = "WAITING";
unsigned long lastTelemetryAt = 0;
bool hasTelemetry = false;

const char PAGE[] PROGMEM = R"HTML(
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Obstacle Robot</title>
  <style>
    body{font:16px system-ui,sans-serif;max-width:640px;margin:3rem auto;padding:0 1rem;background:#101820;color:#f5f7fa}
    h1{margin-bottom:.4rem}p{color:#bdc8d2}.sensors{display:flex;gap:.7rem;margin:1.5rem 0}
    .sensor{flex:1;padding:1rem .5rem;border-radius:.7rem;text-align:center;background:#27343e}
    .blocked{background:#7d3030}.clear{background:#24644b}
    button{padding:.8rem 1.2rem;margin-right:.5rem;border:0;border-radius:.5rem;font:inherit;cursor:pointer}
    #message{min-height:1.5em;color:#9eb2c2}
  </style>
</head>
<body>
  <h1>Obstacle Avoiding Robot</h1>
  <p>Live Nano telemetry and autonomous-mode control over the local robot access point.</p>
  <div class="sensors">
    <div id="left" class="sensor">Left<br>--</div>
    <div id="front" class="sensor">Front<br>--</div>
    <div id="right" class="sensor">Right<br>--</div>
  </div>
  <p>Mode: <strong id="mode">Waiting for Nano</strong> · Action: <strong id="action">--</strong></p>
  <button onclick="control('AUTO')">Resume autonomous</button>
  <button onclick="control('STOP')">Stop motors</button>
  <p id="message"></p>
  <script>
    async function refresh(){
      try{
        const response=await fetch('/api/status');
        const data=await response.json();
        for(const name of ['left','front','right']){
          const element=document.getElementById(name);
          const blocked=data[name+'Blocked'];
          element.className='sensor '+(blocked?'blocked':'clear');
          element.innerHTML=name[0].toUpperCase()+name.slice(1)+'<br>'+(blocked?'Obstacle':'Clear');
        }
        document.getElementById('mode').textContent=data.autonomous?'Autonomous':'Stopped';
        document.getElementById('action').textContent=data.action;
        document.getElementById('message').textContent=data.telemetryAgeMs>1500?'No recent Nano telemetry. Check the UART wiring.':'';
      }catch(error){document.getElementById('message').textContent='Gateway connection lost.';}
    }
    async function control(mode){
      try{
        await fetch('/api/control',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'mode='+mode});
        document.getElementById('message').textContent=mode==='STOP'?'Stop command sent.':'Autonomous mode requested.';
        refresh();
      }catch(error){document.getElementById('message').textContent='Could not send command.';}
    }
    refresh();setInterval(refresh,500);
  </script>
</body>
</html>
)HTML";

void readNanoTelemetry() {
  static String line;
  while (NanoSerial.available() > 0) {
    const char character = static_cast<char>(NanoSerial.read());
    if (character == '\n') {
      int left = 0;
      int front = 0;
      int right = 0;
      int autoMode = 0;
      char nextAction[16] = {};
      if (sscanf(line.c_str(), "S,%d,%d,%d,%d,%15s", &left, &front, &right,
                 &autoMode, nextAction) == 5) {
        leftBlocked = left;
        frontBlocked = front;
        rightBlocked = right;
        autonomous = autoMode != 0;
        action = nextAction;
        lastTelemetryAt = millis();
        hasTelemetry = true;
      }
      line = "";
    } else if (character != '\r' && line.length() < 64) {
      line += character;
    }
  }
}

void handleStatus() {
  const unsigned long age = hasTelemetry ? millis() - lastTelemetryAt : 999999;
  String json = "{\"leftBlocked\":";
  json += leftBlocked ? "true" : "false";
  json += ",\"frontBlocked\":";
  json += frontBlocked ? "true" : "false";
  json += ",\"rightBlocked\":";
  json += rightBlocked ? "true" : "false";
  json += ",\"autonomous\":";
  json += autonomous ? "true" : "false";
  json += ",\"action\":\"" + action + "\",\"telemetryAgeMs\":";
  json += String(age);
  json += "}";
  server.send(200, "application/json", json);
}

void handleControl() {
  if (!server.hasArg("mode")) {
    server.send(400, "text/plain", "Missing mode");
    return;
  }
  const String mode = server.arg("mode");
  if (mode != "STOP" && mode != "AUTO") {
    server.send(400, "text/plain", "Mode must be STOP or AUTO");
    return;
  }
  NanoSerial.println(mode);
  server.send(202, "application/json", "{\"sent\":true}");
}

void setup() {
  NanoSerial.begin(9600, SERIAL_8N1, NANO_RX_PIN, NANO_TX_PIN);
  WiFi.mode(WIFI_AP);
  WiFi.softAP(AP_SSID, AP_PASSWORD);

  server.on("/", HTTP_GET, []() {
    server.send_P(200, "text/html", PAGE);
  });
  server.on("/api/status", HTTP_GET, handleStatus);
  server.on("/api/control", HTTP_POST, handleControl);
  server.begin();
}

void loop() {
  readNanoTelemetry();
  server.handleClient();
}
