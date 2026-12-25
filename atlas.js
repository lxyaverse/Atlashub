/*
 * AtlasHub shared script, loaded by every page.
 *
 * 1. Deep links: page.html?tab=derivatives opens that tab on pages that hold
 *    several simulations (buttons with data-tab="..."). Without ?tab=, the page
 *    opens on the simulation it is named after.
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

  // Pages that hold several simulations all start on their first tab, so "derivatives.html" used to open Limits.
  // Without ?tab=, open the tab the page is named after.
  var OWN_TAB = {
    "2d-vectors": "vectors", "3d-nets": "nets", "3d-planes": "planes", "algebra-scale": "algebra",
    "angles": "angles", "area-and-perimeter": "area", "argand-plane": "complex", "bar-graphs": "graphs",
    "circle-tangents": "tangent", "circle-theorems": "semicircle", "clock-angles": "clock", "congruency-vs-similarity": "congruency",
    "conic-sections": "conics", "coordinate-plane": "coords", "coulombs-law": "coulomb", "derivatives": "derivatives",
    "energy": "coaster", "exponents": "exponents", "galtons-board": "galton", "geometric-progressions": "gp",
    "integration": "integration", "light-dispersion": "dispersion", "linear-programming": "linprog", "matrices-2d": "matrices",
    "multiplication-arrays": "arrays", "number-line": "numberline", "parametric-spirograph": "parametric", "probability": "prob",
    "projectile-motion": "projectile", "quadratic-roots": "roots", "radioactive-decay": "decay", "statistics": "stats",
    "surface-area": "surface", "symmetry": "symmetry", "transformations": "transforms", "trigonometry": "trig",
    "unit-circle": "unitcircle", "venn-diagrams": "venn", "visualized-pi": "pi"
  };
  var tab = params.get("tab") || OWN_TAB[location.pathname.split("/").pop().replace(/\.html$/, "")];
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
