# PLN Token Monitor

A home project for watching a PLN prepaid electricity token. A Cloudflare Worker logs the Smart Life plugs every five minutes, and an ESP32-CAM photographs the meter so the remaining kWh can be read from the picture.

The camera part has only been tested in the Velxio simulator so far.

![Project documentation](docs/documentation.png)

## Layout

    src/        Cloudflare Worker (dashboard, plug log, meter reading)
    firmware/   ESP32-CAM sketch
    schema.sql  D1 tables
    docs/       documentation sheet

## Setup

1. Create a D1 database, load `schema.sql`, and put its id in `wrangler.toml`.
2. Fill in your device IDs in `DEVICES`.
3. Add the secrets with `wrangler secret put`: `PASSWORD`, `TUYA_ID`, `TUYA_SECRET`, `CAM_KEY`. `LOGIN_USER` is optional and defaults to `admin`.
4. `wrangler deploy`
5. In the sketch, set your Wi-Fi, camera key and Worker address, then upload it.

Never commit real keys. Keep them in Cloudflare secrets.

## Known limits

- The reading from the photo can be wrong, and it is saved without a second check.
- The upload from the camera is encrypted, but the sketch does not verify the server certificate.
- Plug values come from Tuya Cloud and can lag behind.
