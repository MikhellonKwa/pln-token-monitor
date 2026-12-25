import { app } from "./client.js";

const CSS = `
* {
  box-sizing: border-box;
}
body {
  font-family: Calibri, Carlito, sans-serif;
  max-width: 480px;
  margin: auto;
  padding: 16px 14px 90px;
  background: #f3f6f5;
  color: #17201d;
  font-size: 17px;
}
[hidden] {
  display: none !important;
}
h1 {
  margin: 0;
  font-size: 26px;
}
h2 {
  margin: 0 0 10px;
  font-size: 18px;
}
.s {
  color: #6b7774;
  font-size: 14px;
}
.c {
  background: #fff;
  border-radius: 18px;
  padding: 16px;
  margin: 12px 0;
  box-shadow: 0 1px 3px #0000000f;
}
.hero {
  background: linear-gradient(135deg, #0f7a53, #16a870);
  color: #fff;
}
.hero .s {
  color: #d9f3e8;
}
.big {
  font-size: 52px;
  font-weight: bold;
  line-height: 1.1;
}
.row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}
.track {
  height: 8px;
  border-radius: 4px;
  background: #ffffff40;
  margin: 10px 0;
}
.track i {
  display: block;
  height: 8px;
  border-radius: 4px;
  background: #fff;
}
.g3 {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.g3 .c {
  margin: 0;
  padding: 12px;
}
.num {
  font-size: 24px;
  font-weight: bold;
}
button,
input {
  font: inherit;
  border-radius: 12px;
  border: 1px solid #d5dedb;
  padding: 10px 14px;
  background: #fff;
  color: #17201d;
}
button {
  cursor: pointer;
}
input {
  width: 100%;
  margin: 4px 0 10px;
}
.main {
  width: 100%;
  background: #12885d;
  color: #fff;
  border: 0;
}
.ghost {
  padding: 6px 12px;
  font-size: 14px;
}
.hero button {
  border: 0;
  color: #0f7a53;
  font-weight: bold;
  padding: 8px 12px;
}
.seg button {
  padding: 3px 10px;
  font-size: 14px;
  border: 0;
  background: #eef2f1;
}
.seg button.on {
  background: #17201d;
  color: #fff;
}
svg {
  width: 100%;
  display: block;
  touch-action: pan-y;
}
svg text {
  font-size: 10px;
  fill: #8a9693;
}
.share {
  display: flex;
  height: 12px;
  border-radius: 6px;
  overflow: hidden;
  background: #eef2f1;
  margin-bottom: 6px;
}
.it {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-top: 1px solid #eef2f1;
}
.it:first-child {
  border: 0;
}
.gr {
  flex: 1;
}
.dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
}
.up {
  color: #d9483b;
}
.down {
  color: #12885d;
}
.sw {
  width: 52px;
  height: 30px;
  border-radius: 15px;
  border: 0;
  background: #cfd8d5;
  position: relative;
  padding: 0;
}
.sw:after {
  content: "";
  position: absolute;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #fff;
  top: 3px;
  left: 3px;
  transition: 0.2s;
}
.sw.on {
  background: #12a36d;
}
.sw.on:after {
  left: 25px;
}
.sw:disabled {
  opacity: 0.4;
}
.cols {
  display: flex;
  align-items: flex-end;
  gap: 6px;
}
.col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.col i {
  width: 100%;
  max-width: 34px;
  border-radius: 6px;
  background: #12a36d;
}
nav {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  background: #fff;
  border-top: 1px solid #e1e8e6;
  padding: 8px 8px 14px;
}
nav button {
  flex: 1;
  max-width: 120px;
  border: 0;
  color: #6b7774;
  padding: 8px 0;
}
nav button.on {
  background: #e2f3ec;
  color: #0f7a53;
  font-weight: bold;
}
`;

const stat = (a, i, u, j) =>
  '<div class="c"><div class="s">' +
  a +
  '</div><div><span class="num" id="' +
  i +
  '">-</span> ' +
  u +
  '</div><div class="s" id="' +
  j +
  '"></div></div>';
const card = (t, body) => '<div class="c"><h2>' + t + "</h2>" + body + "</div>";
const BODY =
  '<div class="row"><h1>Miracle House</h1><div class="s" id="upd"></div></div><div class="s" id="per">Loading...</div>' +
  '<section id="home"><div class="c hero"><div class="row"><div class="s">Token left (estimate)</div><button id="go">Update meter</button></div><div><span class="big" id="left">-</span> kWh</div><div class="track"><i id="bar"></i></div><div class="row"><div>Runs out in <b id="days">-</b></div><div>around <b id="empty">-</b></div></div><div class="s" id="note"></div></div>' +
  '<div class="g3">' +
  stat("Now", "now", "W", "mo") +
  stat("Today", "today", "kWh", "todayr") +
  stat("Period", "used", "kWh", "usedr") +
  "</div>" +
  '<div class="c"><div class="row"><h2>Power</h2><div class="seg"><button id="h1">1h</button> <button id="h6" class="on">6h</button> <button id="h24">24h</button></div></div><svg id="ch" viewBox="0 0 360 170"></svg><div class="s" id="tip"></div></div>' +
  card("Where it goes", '<div class="share" id="share"></div><div id="shl"></div>') +
  card("Latest changes", '<div id="log"></div>') +
  "</section>" +
  '<section id="dev" hidden>' +
  card("Smart plugs", '<div id="plugs"></div>') +
  card(
    "Other appliances",
    '<div id="loads"></div><form id="g"><input name="nama" placeholder="Appliance, e.g. Fridge" required><input name="watt" type="number" step="any" inputmode="decimal" placeholder="Watt" required><input name="jam" type="number" step="any" inputmode="decimal" placeholder="Hours on per day" required><button class="main">Add appliance</button><div class="s">Only add things that are not on a smart plug.</div></form>',
  ) +
  "</section>" +
  '<section id="use" hidden>' +
  card("kWh per day", '<div class="cols" id="days7"></div>') +
  card("This period by device", '<div id="by"></div>') +
  '<div class="s">1300 VA, B1 tariff Rp966/kWh, tax not included</div></section>' +
  '<section id="token" hidden>' +
  card(
    "Meter reading",
    '<form id="f"><label class="s">kWh shown on the meter now</label><input name="sisa" type="number" step="any" min="0" inputmode="decimal" required><label class="s">New token added, kWh (optional)</label><input name="isi" type="number" step="any" min="0" inputmode="decimal"><button class="main">Save</button></form>',
  ) +
  card("Readings", '<div id="hist"></div>') +
  card("Token purchases", '<div id="buy"></div>') +
  "</section>" +
  '<nav><button id="n-home" class="on">Home</button><button id="n-dev">Devices</button><button id="n-use">Usage</button><button id="n-token">Token</button></nav>';

export const PAGE =
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  "<title>Miracle House</title><style>" +
  CSS +
  "</style>" +
  BODY +
  "<script>var __name=function(f){return f};(" +
  app +
  ")()</" +
  "script></html>";
