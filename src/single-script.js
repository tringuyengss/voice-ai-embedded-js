(function () {
  // Idempotent check - prevent multiple injections from Google Tag Manager
  if (
    window.AICalling ||
    document.querySelector('[data-aicalling-injected="true"]')
  ) {
    console.log("✨ AI Calling - Already injected, skipping");
    return;
  }

  // Mark as injected immediately to prevent race conditions
  document.documentElement.setAttribute("data-aicalling-injected", "true");

  // Append CDN script to head
  var cdnScript = document.createElement("script");
  cdnScript.src =
    "https://cdn.jsdelivr.net/gh/tringuyengss/voice-ai-embedded-js/src/script.js";
  cdnScript.setAttribute("data-aicalling-cdn", "true");
  document.head.appendChild(cdnScript);

  // Wait for CDN script to load before initializing
  cdnScript.onload = function () {
    // Create <script> tag for initialization and append to <body>
    var initScript = document.createElement("script");
    initScript.setAttribute("data-aicalling-init", "true");
    initScript.textContent =
      "(function () {\n" +
      "  // Wait for DOM to be ready\n" +
      "  function initAICalling() {\n" +
      "    new AICalling({\n" +
      '      publicApiKey: "pk-9Fcz67x5vTft3gw4GEVkklpVLwGeoyHPtKjNzUQlLYJXx_8VLTr234iBrqquq",\n' +
      '      formSelector: "#contact-form",\n' +
      "      isMultiStep: true,\n" +
      "      debug: true,\n" +
      "      fieldMapping: {\n" +
      "        full_name: \"input[name='full_name']\",\n" +
      "        company_name: \"input[name='company_name']\",\n" +
      "        phone: \"input[name='phone']\",\n" +
      "        email: \"input[name='email']\",\n" +
      "      },\n" +
      "    });\n" +
      "  }\n" +
      "\n" +
      "  initAICalling();\n" +
      "})();\n";

    // Ensure body exists before appending
    if (document.body) {
      document.body.appendChild(initScript);
    } else {
      // If body doesn't exist yet, wait for it
      var observer = new MutationObserver(function (mutations, obs) {
        if (document.body) {
          document.body.appendChild(initScript);
          obs.disconnect();
        }
      });
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
      });
    }

    console.log("✨ AI Calling - Injected successfully");
  };
})();
