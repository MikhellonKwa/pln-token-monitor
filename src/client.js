// Runs in the browser. It is injected into the page as text.
export function app() {
  var $ = function (id) {
    return document.getElementById(id);
  };
  var data = null;
  var history = null;
  var hours = 6;
  var num = function (value, digits) {
    return (+value || 0).toLocaleString("en-US", {
      maximumFractionDigits: digits === undefined ? 1 : digits,
    });
  };
  var rupiah = function (value) {
    return "Rp" + num(value, 0);
  };
  var date = function (seconds) {
    return new Date(seconds * 1000).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "Asia/Jakarta",
    });
  };
  var clock = function (seconds) {
    return new Date((seconds + 25200) * 1000).toISOString().slice(11, 16);
  };
  var colors = ["#f08c2e", "#2f80ed", "#9b6ef3", "#d4a81e"];
  function create(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function setText(id, text) {
    $(id).textContent = text;
  }
  function listRow(title, sub, right, color) {
    var row = create("div", "it");
    var info = create("div", "gr");
    var dot = create("i", "dot");
    if (color) {
      dot.style.background = color;
      row.append(dot);
    }
    info.append(create("b", "", title));
    if (sub) info.append(create("div", "s", sub));
    row.append(info);
    if (right) row.append(right);
    return row;
  }
  function fillList(id, rows, emptyText) {
    $(id).replaceChildren.apply($(id), rows.length ? rows : [create("div", "s", emptyText)]);
  }
  function smallButton(label, onClick) {
    var button = create("button", "ghost", label);
    button.onclick = onClick;
    return button;
  }
  function send(url, method, body) {
    return fetch(url, { method: method, headers: { "x-aksi": "1" }, body: JSON.stringify(body) }).then(
      function (r) {
        if (r.ok) {
          load();
          return true;
        }
        return r.json().then(function (j) {
          alert(j.error);
          return false;
        });
      },
    );
  }
  function tab(name) {
    ["home", "dev", "use", "token"].forEach(function (k) {
      $(k).hidden = k !== name;
      $("n-" + k).className = k === name ? "on" : "";
    });
    window.scrollTo(0, 0);
    if (name === "home") chart();
  }
  function toggle(plug) {
    var button = create("button", "sw" + (plug.on ? " on" : ""));
    button.disabled = !!(plug.locked || plug.error);
    button.setAttribute("aria-label", (plug.on ? "Turn off " : "Turn on ") + plug.name);
    button.onclick = function () {
      var w =
        plug.name === "System" && plug.on
          ? " This also cuts the router. Only the button on the plug can turn it back on."
          : "";
      if (confirm((plug.on ? "Turn off " : "Turn on ") + plug.name + "?" + w))
        send("/api/switch", "POST", { id: plug.id, on: !plug.on });
    };
    return button;
  }
  function show() {
    var d = data;
    setText("per", date(d.period.start) + " to " + date(d.period.end - 1));
    setText("left", d.left === null ? "-" : num(d.left));
    setText("days", d.days === null ? "-" : Math.floor(d.days) + " days");
    setText("empty", d.days === null ? "-" : date(Date.now() / 1000 + d.days * 86400));
    $("bar").style.width =
      (d.left === null ? 0 : Math.max(3, Math.min(100, (d.left / (d.left + d.used || 1)) * 100))) + "%";
    setText(
      "note",
      d.days === null
        ? "Add appliances, or save a second meter reading after 12 hours."
        : num(d.perDay, 2) + " kWh per day, based on " + d.basis,
    );
    var totalWatt = d.devices.reduce(function (a, v) {
      return a + (v.on ? v.watt : 0);
    }, 0);
    setText("now", num(totalWatt, 0));
    setText("mo", rupiah(totalWatt * 0.72 * d.tariff) + " per 30 days");
    setText("used", num(d.used, 1));
    setText("usedr", rupiah(d.used * d.tariff));
    $("share").replaceChildren.apply(
      $("share"),
      d.devices.map(function (v, i) {
        var s = create("span");
        s.style.cssText =
          "width:" + (v.on && totalWatt ? (v.watt / totalWatt) * 100 : 0) + "%;background:" + colors[i % 4];
        return s;
      }),
    );
    fillList(
      "shl",
      d.devices.map(function (v, i) {
        return listRow(
          v.name,
          v.error || (v.on ? num(totalWatt ? (v.watt / totalWatt) * 100 : 0, 0) + "% of total" : "Off"),
          create("b", "", v.error ? "-" : num(v.on ? v.watt : 0, 0) + " W"),
          colors[i % 4],
        );
      }),
      "No devices",
    );
    fillList(
      "plugs",
      d.devices.map(function (v, i) {
        return listRow(
          v.name,
          v.error || (v.on ? num(v.watt, 0) + " W now" : "Off") + (v.locked ? ", always on" : ""),
          toggle(v),
          colors[i % 4],
        );
      }),
      "No devices",
    );
    fillList(
      "loads",
      d.loads.map(function (l) {
        return listRow(
          l.nama,
          l.watt + " W, " + l.jam + " h per day",
          smallButton("Delete", function () {
            if (confirm("Delete " + l.nama + "?")) send("/api/load", "DELETE", { id: l.id });
          }),
        );
      }),
      "Nothing added yet",
    );
    fillList(
      "by",
      d.byDevice.map(function (v) {
        return listRow(
          v.device,
          "Peak " + num(v.peak, 0) + " W",
          create("b", "", num(v.kwh, 2) + " kWh, " + rupiah(v.kwh * d.tariff)),
        );
      }),
      "No data yet",
    );
    fillList(
      "hist",
      d.history.map(function (h, i) {
        return listRow(
          num(h.sisa, 2) + " kWh",
          date(h.ts) + (h.isi ? ", added " + num(h.isi, 2) + " kWh" : ""),
          i
            ? null
            : smallButton("Delete", function () {
                if (confirm("Delete the last reading?")) send("/api/meter", "DELETE", {});
              }),
        );
      }),
      "No readings yet",
    );
    if (d.photo) {
      var c = $("cam") || create("div", "c");
      if (!c.id) {
        c.id = "cam";
        c.append(create("h2", "", "Meter camera"), create("div", "s"), create("img"));
        c.lastChild.style.cssText = "width:100%;border-radius:12px";
        c.lastChild.alt = "Meter photo";
        $("token").prepend(c);
        setInterval(function () {
          if (!$("token").hidden) c.children[2].src = "/api/photo?t=" + Date.now();
        }, 5000);
      }
      c.children[1].textContent = date(d.photo) + " " + clock(d.photo);
      if (c.children[2].dataset.ts != d.photo) {
        c.children[2].dataset.ts = d.photo;
        c.children[2].src = "/api/photo?t=" + d.photo;
      }
      var o = $("air");
      if (!o) {
        o = create("div");
        o.id = "air";
        c.append(o);
      }
      var a = d.ai;
      o.replaceChildren(
        create(
          "p",
          "",
          !a
            ? "AI has not read a photo yet"
            : a.kwh === null
              ? "AI could not read the number (" + date(a.ts) + " " + clock(a.ts) + ")"
              : "AI read: " +
                num(a.kwh, 2) +
                " kWh (" +
                date(a.ts) +
                " " +
                clock(a.ts) +
                ")" +
                (a.note ? ", " + a.note : ""),
        ),
        smallButton("Read now", function () {
          send("/api/read", "POST", {});
        }),
      );
      if (a && a.kwh !== null)
        o.append(
          smallButton("Use this value", function () {
            if (confirm("Save " + num(a.kwh, 2) + " kWh as your meter reading?"))
              send("/api/meter", "POST", { sisa: a.kwh });
          }),
        );
    }
    fillList(
      "buy",
      d.purchases.map(function (b) {
        return listRow(
          rupiah(b.rupiah),
          date(b.ts) + ", fee " + rupiah(b.admin),
          b.kwh ? create("b", "", num(b.kwh, 2) + " kWh") : null,
        );
      }),
      "No purchases yet",
    );
  }
  function chart() {
    if (!history) return;
    var byTime = {};
    var names = {};
    history.rows.forEach(function (r) {
      (byTime[r.ts] = byTime[r.ts] || {})[r.device] = r.watt;
      names[r.device] = 1;
    });
    names = Object.keys(names);
    var allTimes = Object.keys(byTime)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      });
    if (!allTimes.length) {
      setText("tip", "No data yet");
      return;
    }
    var totalAt = function (s) {
      return names.reduce(function (a, k) {
        return a + (byTime[s][k] || 0);
      }, 0);
    };
    var newest = allTimes[allTimes.length - 1];
    var times = allTimes.filter(function (s) {
      return s >= newest - hours * 3600;
    });
    var totals = times.map(totalAt);
    var peak = Math.max.apply(null, totals);
    var max = Math.ceil(Math.max(peak, 10) / 50) * 50;
    var toX = function (s) {
      return 4 + ((s - times[0]) / Math.max(1, newest - times[0])) * 352;
    };
    var toY = function (w) {
      return 150 - (w / max) * 135;
    };
    var points = times
      .map(function (s) {
        return toX(s).toFixed(1) + "," + toY(totalAt(s)).toFixed(1);
      })
      .join(" ");
    var svg =
      '<defs><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12a36d" stop-opacity=".3"/><stop offset="1" stop-color="#12a36d" stop-opacity="0"/></linearGradient></defs>';
    [0, 0.5, 1].forEach(function (q) {
      svg +=
        '<line x1="4" x2="356" y1="' +
        toY(max * q) +
        '" y2="' +
        toY(max * q) +
        '" stroke="#e6ecea"/><text x="356" y="' +
        (toY(max * q) - 3) +
        '" text-anchor="end">' +
        num(max * q, 0) +
        " W</text>";
    });
    svg +=
      '<polygon fill="url(#gr)" points="4,150 ' +
      points +
      " " +
      toX(newest) +
      ',150"/><polyline fill="none" stroke="#12a36d" stroke-width="2.5" stroke-linejoin="round" points="' +
      points +
      '"/>';
    svg +=
      '<text x="4" y="166">' +
      clock(times[0]) +
      '</text><text x="356" y="166" text-anchor="end">' +
      clock(newest) +
      '</text><line id="cur" y1="12" y2="150" stroke="#17201d" stroke-dasharray="3" visibility="hidden"/>';
    $("ch").innerHTML = svg;
    var avg =
      totals.reduce(function (a, b) {
        return a + b;
      }, 0) / totals.length;
    setText(
      "tip",
      "Low " +
        num(Math.min.apply(null, totals), 0) +
        " W, average " +
        num(avg, 0) +
        " W, peak " +
        num(peak, 0) +
        " W",
    );
    $("ch").onpointerdown = $("ch").onpointermove = function (e) {
      var b = this.getBoundingClientRect();
      var x = ((e.clientX - b.left) / b.width) * 360;
      var s = times.reduce(function (a, c) {
        return Math.abs(toX(c) - x) < Math.abs(toX(a) - x) ? c : a;
      }, times[0]);
      var c = $("cur");
      c.setAttribute("x1", toX(s));
      c.setAttribute("x2", toX(s));
      c.setAttribute("visibility", "visible");
      setText(
        "tip",
        clock(s) +
          "  total " +
          num(totalAt(s), 0) +
          " W (" +
          names
            .map(function (k) {
              return k + " " + num(byTime[s][k], 0);
            })
            .join(", ") +
          ")",
      );
    };
    var rows = [];
    for (var i = allTimes.length - 1; i > 0 && rows.length < 8; i--) {
      var d = totalAt(allTimes[i]) - totalAt(allTimes[i - 1]);
      if (Math.abs(d) < 5) continue;
      var a = create("b", d > 0 ? "up" : "down", (d > 0 ? "+" : "-") + num(Math.abs(d), 0) + " W");
      rows.push(listRow(num(totalAt(allTimes[i]), 0) + " W", clock(allTimes[i]), a));
    }
    fillList("log", rows, "No changes yet");
    var today = Math.floor((newest + 25200) / 86400);
    var td = history.daily.filter(function (x) {
      return x.day === today;
    })[0];
    var k = td ? td.kwh : 0;
    setText("today", num(k, 2));
    setText("todayr", rupiah(k * history.tariff));
    var days = history.daily.slice(-10);
    var dm = Math.max.apply(
      null,
      days
        .map(function (x) {
          return x.kwh;
        })
        .concat([0.01]),
    );
    fillList(
      "days7",
      days.map(function (x) {
        var c = create("div", "col");
        var b = create("i");
        b.style.height = Math.max(3, (x.kwh / dm) * 100) + "px";
        c.append(
          create("small", "", num(x.kwh, 1)),
          b,
          create("small", "s", date(x.day * 86400).split(" ")[0]),
        );
        return c;
      }),
      "No data yet",
    );
  }
  function load() {
    fetch("/api/data").then(function (r) {
      return r.json().then(function (d) {
        if (!r.ok) return setText("per", d.error);
        data = d;
        show();
      });
    });
    fetch("/api/log")
      .then(function (r) {
        return r.json();
      })
      .then(function (d) {
        history = d;
        chart();
        setText("upd", "Updated " + clock(Date.now() / 1000));
      });
  }
  ["home", "dev", "use", "token"].forEach(function (k) {
    $("n-" + k).onclick = function () {
      tab(k);
    };
  });
  [1, 6, 24].forEach(function (h) {
    $("h" + h).onclick = function () {
      hours = h;
      [1, 6, 24].forEach(function (j) {
        $("h" + j).className = j === h ? "on" : "";
      });
      chart();
    };
  });
  $("go").onclick = function () {
    tab("token");
  };
  [
    ["f", "/api/meter"],
    ["g", "/api/load"],
  ].forEach(function (p) {
    $(p[0]).onsubmit = function (e) {
      e.preventDefault();
      var f = e.target;
      send(p[1], "POST", Object.fromEntries(new FormData(f))).then(function (ok) {
        if (ok) f.reset();
      });
    };
  });
  load();
  setInterval(load, 60000);
  var lastRead;
  setInterval(function () {
    if (!document.hidden)
      fetch("/api/last")
        .then(function (r) {
          return r.json();
        })
        .then(function (d) {
          if (lastRead !== undefined && d.t !== lastRead) load();
          lastRead = d.t;
        });
  }, 10000);
}
