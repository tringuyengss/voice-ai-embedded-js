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

  // Create <script> tag for class definition and append to <head>
  var classScript = document.createElement("script");
  classScript.setAttribute("data-aicalling-class", "true");
  classScript.textContent =
    "class AICalling {\n" +
    "  // Singleton instance\n" +
    "  static #instance = null;\n" +
    "\n" +
    '  // #AI_CALLING_URL = "https://voice-ai-console-stg.vercel.app";\n' +
    '  #AI_CALLING_URL = "http://localhost:3000";\n' +
    "\n" +
    "  constructor(config) {\n" +
    "    // Return existing instance if already created (Singleton pattern)\n" +
    "    if (AICalling.#instance) {\n" +
    '      console.log("Returning existing instance");\n' +
    "      return AICalling.#instance;\n" +
    "    }\n" +
    "\n" +
    '    console.log("Creating new instance");\n' +
    "\n" +
    "    this.publicApiKey = config.publicApiKey;\n" +
    "    this.formSelector = config.formSelector;\n" +
    "    this.fieldMapping = config.fieldMapping;\n" +
    "    this.isMultiStep = config.isMultiStep || false;\n" +
    "    this.debug = config.debug || false;\n" +
    "\n" +
    "    // Store form data across steps (for SPA compatibility)\n" +
    "    this.formState = {\n" +
    '      company_name: "",\n' +
    '      full_name: "",\n' +
    '      phone: "",\n' +
    '      email: "",\n' +
    "    };\n" +
    "\n" +
    "    // Store observers for cleanup\n" +
    "    this.observers = [];\n" +
    "\n" +
    "    // Store this instance\n" +
    "    AICalling.#instance = this;\n" +
    "\n" +
    "    this.init();\n" +
    "  }\n" +
    "\n" +
    "  async init() {\n" +
    "    const form = document.querySelector(this.formSelector);\n" +
    "    if (!form) return;\n" +
    "\n" +
    "    // Listen for form submission\n" +
    "    form.addEventListener(\n" +
    '      "submit",\n' +
    "      async () => {\n" +
    "        // Don't prevent default - let normal submission proceed\n" +
    "        await this.#handleSubmission(form);\n" +
    "      },\n" +
    "      false\n" +
    "    );\n" +
    "\n" +
    "    // Set up input tracking for multi-step forms\n" +
    "    if (this.isMultiStep) {\n" +
    "      this.#setupInputTracking(form);\n" +
    "    }\n" +
    "\n" +
    '    this.#log("Initialized");\n' +
    "  }\n" +
    "\n" +
    "  // Public method: Get current form state\n" +
    "  getFormState() {\n" +
    "    return { ...this.formState };\n" +
    "  }\n" +
    "\n" +
    "  #setupInputTracking(form) {\n" +
    "    // Track changes for all mapped fields\n" +
    "    Object.keys(this.fieldMapping).forEach((fieldKey) => {\n" +
    "      const selector = this.fieldMapping[fieldKey];\n" +
    "\n" +
    "      // Use MutationObserver to detect when fields are added to DOM (for SPA)\n" +
    "      const observer = new MutationObserver(() => {\n" +
    "        const field = form.querySelector(selector);\n" +
    "        if (field && !field.dataset.aiCallingTracked) {\n" +
    "          // Mark as tracked to avoid duplicate listeners\n" +
    '          field.dataset.aiCallingTracked = "true";\n' +
    "\n" +
    "          // Add change and input event listeners\n" +
    '          ["change", "input", "blur"].forEach((eventType) => {\n' +
    "            field.addEventListener(eventType, () => {\n" +
    "              this.formState[fieldKey] = field.value.trim();\n" +
    "              this.#log(\n" +
    "                `Field updated: ${fieldKey} =`,\n" +
    "                this.formState[fieldKey]\n" +
    "              );\n" +
    "            });\n" +
    "          });\n" +
    "\n" +
    "          // Initialize with current value if exists\n" +
    "          if (field.value) {\n" +
    "            this.formState[fieldKey] = field.value.trim();\n" +
    "          }\n" +
    "        }\n" +
    "      });\n" +
    "\n" +
    "      // Start observing the form for changes\n" +
    "      observer.observe(form, {\n" +
    "        childList: true,\n" +
    "        subtree: true,\n" +
    "      });\n" +
    "\n" +
    "      // Store observer for cleanup\n" +
    "      this.observers.push(observer);\n" +
    "\n" +
    "      // Also check if field already exists in DOM\n" +
    "      const existingField = form.querySelector(selector);\n" +
    "      if (existingField && !existingField.dataset.aiCallingTracked) {\n" +
    '        existingField.dataset.aiCallingTracked = "true";\n' +
    "\n" +
    '        ["change", "input", "blur"].forEach((eventType) => {\n' +
    "          existingField.addEventListener(eventType, () => {\n" +
    "            this.formState[fieldKey] = existingField.value.trim();\n" +
    "            this.#log(`Field updated: ${fieldKey} =`, this.formState[fieldKey]);\n" +
    "          });\n" +
    "        });\n" +
    "\n" +
    "        if (existingField.value) {\n" +
    "          this.formState[fieldKey] = existingField.value.trim();\n" +
    "        }\n" +
    "      }\n" +
    "    });\n" +
    "  }\n" +
    "\n" +
    "  async #handleSubmission(form) {\n" +
    "    try {\n" +
    "      // Extract and validate data\n" +
    "      const formData = this.#extractFormData(form);\n" +
    '      this.#log("Form data:", formData);\n' +
    "      const { success, errorMessages } = this.#validateData(formData);\n" +
    "      if (!success) {\n" +
    '        throw new Error(`Invalid form data: ${errorMessages.join(", ")}`);\n' +
    "      }\n" +
    "\n" +
    "      const sessionToken = await this.#getSessionToken();\n" +
    "      await this.#sendToBackend(formData, sessionToken);\n" +
    "    } catch (error) {\n" +
    '      this.#log("Error:", error);\n' +
    "    }\n" +
    "  }\n" +
    "\n" +
    "  #validateData(data) {\n" +
    "    // Basic client-side validation to ensure the data is not empty\n" +
    "    // Server must re-validate\n" +
    "    let errorMessages = [];\n" +
    "    if (!data.phone || data.phone.length < 1) {\n" +
    '      errorMessages.push("Phone number is required");\n' +
    "    }\n" +
    "    if (!data.email || data.email.length < 1) {\n" +
    '      errorMessages.push("Email is required");\n' +
    "    }\n" +
    "    if (!data.full_name || data.full_name.length < 1) {\n" +
    '      errorMessages.push("Full name is required");\n' +
    "    }\n" +
    "    if (!data.company_name || data.company_name.length < 1) {\n" +
    '      errorMessages.push("Company name is required");\n' +
    "    }\n" +
    "    if (errorMessages.length > 0) {\n" +
    "      return { success: false, errorMessages: errorMessages };\n" +
    "    }\n" +
    "\n" +
    "    return { success: true, errorMessages: [] };\n" +
    "  }\n" +
    "\n" +
    "  #extractFormData(form) {\n" +
    "    // For multi-step forms, use formState (works for both DOM-rendered and SPA)\n" +
    "    // For simple forms, query DOM directly\n" +
    "    const data = this.isMultiStep\n" +
    "      ? { ...this.formState }\n" +
    "      : {\n" +
    "          company_name: this.#getFieldValue(\n" +
    "            form,\n" +
    "            this.fieldMapping.company_name\n" +
    "          ),\n" +
    "          full_name: this.#getFieldValue(form, this.fieldMapping.full_name),\n" +
    "          phone: this.#getFieldValue(form, this.fieldMapping.phone),\n" +
    "          email: this.#getFieldValue(form, this.fieldMapping.email),\n" +
    "        };\n" +
    "\n" +
    "    // Sanitize all inputs\n" +
    "    Object.keys(data).forEach((key) => {\n" +
    '      if (typeof data[key] === "string") {\n' +
    "        data[key] = this.#sanitize(data[key]);\n" +
    "      }\n" +
    "    });\n" +
    "\n" +
    "    return data;\n" +
    "  }\n" +
    "\n" +
    "  #getFieldValue(form, selector) {\n" +
    "    // Query DOM for field value (used for simple forms)\n" +
    "    const field = form.querySelector(selector);\n" +
    '    return field ? field.value.trim() : "";\n' +
    "  }\n" +
    "\n" +
    "  // XSS prevention and input sanitization\n" +
    "  #sanitize(input) {\n" +
    "    let sanitized = input;\n" +
    "\n" +
    "    // Remove HTML tags and potentially dangerous characters\n" +
    "    sanitized = sanitized\n" +
    '      .replace(/<[^>]*>/g, "") // Remove HTML tags\n' +
    '      .replace(/[<>]/g, "") // Remove remaining angle brackets\n' +
    '      .replace(/javascript:/gi, "") // Remove javascript: protocol\n' +
    '      .replace(/on\\\\w+\\\\s*=/gi, "") // Remove event handlers (onclick=, onload=, etc.)\n' +
    '      .replace(/&lt;/gi, "") // Remove HTML entity for <\n' +
    '      .replace(/&gt;/gi, "") // Remove HTML entity for >\n' +
    '      .replace(/&#/g, "") // Remove HTML entities with numeric codes\n' +
    '      .replace(/\\\\x00/g, ""); // Remove null bytes\n' +
    "\n" +
    "    // Remove script-related keywords\n" +
    "    sanitized = sanitized\n" +
    '      .replace(/script/gi, "")\n' +
    '      .replace(/iframe/gi, "")\n' +
    '      .replace(/embed/gi, "")\n' +
    '      .replace(/object/gi, "");\n' +
    "\n" +
    "    // Normalize whitespace\n" +
    "    sanitized = sanitized\n" +
    '      .replace(/\\\\s+/g, " ") // Replace multiple spaces with single space\n' +
    "      .trim(); // Trim leading/trailing whitespace\n" +
    "\n" +
    "    // Enforce maximum length\n" +
    "    sanitized = sanitized.substring(0, 500);\n" +
    "\n" +
    "    return sanitized;\n" +
    "  }\n" +
    "\n" +
    "  async #getSessionToken() {\n" +
    "    const response = await fetch(\n" +
    "      `${this.#AI_CALLING_URL}/api/v1/session-token`,\n" +
    "      {\n" +
    '        method: "POST",\n' +
    "        headers: {\n" +
    '          "Content-Type": "application/json",\n' +
    '          "X-Public-API-Key": this.publicApiKey,\n' +
    "        },\n" +
    "      }\n" +
    "    );\n" +
    "\n" +
    "    const result = await response.json();\n" +
    "    if (!response.ok)\n" +
    "      throw new Error(`Token generation failed: ${result.error}`);\n" +
    "\n" +
    '    this.#log("Token generated");\n' +
    "\n" +
    "    return result.token;\n" +
    "  }\n" +
    "\n" +
    "  async #sendToBackend(data, token) {\n" +
    "    const response = await fetch(`${this.#AI_CALLING_URL}/api/v1/call`, {\n" +
    '      method: "POST",\n' +
    "      headers: {\n" +
    '        "Content-Type": "application/json",\n' +
    '        "X-Session-Token": token,\n' +
    "      },\n" +
    "      body: JSON.stringify(data),\n" +
    "      signal: AbortSignal.timeout(10000), // 10s timeout\n" +
    "    });\n" +
    "\n" +
    "    const result = await response.json();\n" +
    "    if (!response.ok) throw new Error(`Backend error: ${result.error}`);\n" +
    "\n" +
    '    this.#log("Data sent to backend");\n' +
    "\n" +
    "    return result;\n" +
    "  }\n" +
    "\n" +
    "  #log(...args) {\n" +
    "    if (this.debug) {\n" +
    '      console.log("✨ AI Calling -", ...args);\n' +
    "    }\n" +
    "  }\n" +
    "}\n";

  // Create <script> tag for initialization and append to <body>
  var initScript = document.createElement("script");
  initScript.setAttribute("data-aicalling-init", "true");
  initScript.textContent =
    "(function () {\n" +
    classScript.textContent +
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
    // "  // Execute when DOM is ready\n" +
    // '  if (document.readyState === "loading") {\n' +
    // '    document.addEventListener("DOMContentLoaded", initAICalling);\n' +
    // "  } else {\n" +
    // "    initAICalling();\n" +
    // "  }\n" +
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
})();
