/*
 * AtlasHub shared script, loaded by every page.
 *
 * 1. Deep links: page.html?tab=derivatives opens that tab on pages that hold
 *    several simulations (buttons with data-tab="...").
 * 2. Coaching-centre links: share https://<your-site>/?centre=ace-sikar and every
 *    simulation that browser opens afterwards is counted for that centre.
 * 3. Usage tracking with Umami (cookie-free). Off until you paste a website ID.
 */
(function () {
  // Paste your Umami website ID here to turn tracking on (free account at https://umami.is).
  // Leave it empty and nothing is tracked.
  var UMAMI_WEBSITE_ID = "";

  var params = new URLSearchParams(location.search);

  var centre = params.get("centre");
  try {
    if (centre) localStorage.setItem("atlashub_centre", centre);
    else centre = localStorage.getItem("atlashub_centre");
  } catch (e) {
    /* storage blocked: centre stays as given in the URL, if any */
  }

  var tab = params.get("tab");
  if (tab) {
    var openTab = function () {
      var buttons = document.querySelectorAll("[data-tab]");
      for (var i = 0; i < buttons.length; i++) {
        if (buttons[i].getAttribute("data-tab") === tab) {
          buttons[i].click();
          return;
        }
      }
    };
    if (document.readyState === "complete") openTab();
    else window.addEventListener("load", openTab);
  }

  if (!UMAMI_WEBSITE_ID || location.protocol === "file:") return;

  var page = location.pathname.split("/").pop() || "index.html";
  var tracker = document.createElement("script");
  tracker.defer = true;
  tracker.src = "https://cloud.umami.is/script.js";
  tracker.setAttribute("data-website-id", UMAMI_WEBSITE_ID);
  tracker.addEventListener("load", function () {
    if (!window.umami) return;
    window.umami.track("open-simulation", {
      page: decodeURIComponent(page),
      tab: tab || "",
      centre: centre || "none"
    });
  });
  document.head.appendChild(tracker);
})();
