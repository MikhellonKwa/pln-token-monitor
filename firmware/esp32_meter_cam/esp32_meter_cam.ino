// Miracle House meter camera. Board: AI Thinker ESP32-CAM
#include "esp_camera.h"
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>

// ===== FILL THESE IN =====
const char* WIFI_NAME = "YOUR_WIFI_NAME";      // 2.4 GHz only
const char* WIFI_PASS = "YOUR_WIFI_PASSWORD";
const char* CAM_KEY   = "YOUR_CAMERA_KEY";     // same as CAM_KEY in Cloudflare
// =========================

const char* URL = "https://YOUR-WORKER.workers.dev/api/photo";
const int  INTERVAL_SECONDS = 30;    // 30 while aiming and focusing, then 1800
const bool USE_FLASH = false;        // true if the display is too dark

void setup() {
  Serial.begin(115200);
  pinMode(4, OUTPUT);                // onboard flash LED
  digitalWrite(4, LOW);

  camera_config_t c = {};
  c.ledc_channel = LEDC_CHANNEL_0;
  c.ledc_timer = LEDC_TIMER_0;
  c.pin_d0 = 5;   c.pin_d1 = 18;  c.pin_d2 = 19;  c.pin_d3 = 21;
  c.pin_d4 = 36;  c.pin_d5 = 39;  c.pin_d6 = 34;  c.pin_d7 = 35;
  c.pin_xclk = 0; c.pin_pclk = 22; c.pin_vsync = 25; c.pin_href = 23;
  c.pin_sccb_sda = 26; c.pin_sccb_scl = 27;
  c.pin_pwdn = 32; c.pin_reset = -1;
  c.xclk_freq_hz = 20000000;
  c.pixel_format = PIXFORMAT_JPEG;
  c.frame_size = FRAMESIZE_SVGA;     // 800 x 600
  c.jpeg_quality = 12;
  c.fb_count = 1;

  if (esp_camera_init(&c) != ESP_OK) {
    Serial.println("Camera failed. Check the ribbon cable and power.");
    delay(5000);
    ESP.restart();
  }
}

bool connectWifi() {
  if (WiFi.status() == WL_CONNECTED) return true;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_NAME, WIFI_PASS);
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) delay(500);
  return WiFi.status() == WL_CONNECTED;
}

void sendPhoto() {
  if (USE_FLASH) { digitalWrite(4, HIGH); delay(300); }
  // drop old frames so the photo is current
  for (int i = 0; i < 3; i++) {
    camera_fb_t* old = esp_camera_fb_get();
    if (old) esp_camera_fb_return(old);
  }
  camera_fb_t* fb = esp_camera_fb_get();
  digitalWrite(4, LOW);
  if (!fb) { Serial.println("No picture"); return; }

  WiFiClientSecure client;
  client.setInsecure();              // encrypted, but server certificate is not checked
  HTTPClient http;
  if (http.begin(client, URL)) {
    http.addHeader("Content-Type", "image/jpeg");
    http.addHeader("x-cam-key", CAM_KEY);
    int code = http.POST(fb->buf, fb->len);
    Serial.printf("Upload: %d (%u bytes)\n", code, (unsigned)fb->len);
    http.end();
  }
  esp_camera_fb_return(fb);
}

void loop() {
  if (connectWifi()) sendPhoto();
  else Serial.println("WiFi not connected");
  delay(INTERVAL_SECONDS * 1000UL);
}
