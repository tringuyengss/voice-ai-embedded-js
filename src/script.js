class AICalling {
  #AI_CALLING_URL = "https://voice-ai-console-stg.vercel.app";

  constructor(config) {
    this.publicApiKey = config.publicApiKey;
    this.formSelector = config.formSelector;
    this.fieldMapping = config.fieldMapping;
    this.isMultiStep = config.isMultiStep || false;
    this.debug = config.debug || false;

    // Store form data across steps (for SPA compatibility)
    this.formState = {
      company_name: "",
      full_name: "",
      phone: "",
      email: "",
    };

    // Store observers for cleanup
    this.observers = [];

    this.init();
  }

  async init() {
    const form = document.querySelector(this.formSelector);
    if (!form) return;

    // Listen for form submission
    form.addEventListener(
      "submit",
      async () => {
        // Don't prevent default - let normal submission proceed
        await this.handleSubmission(form);
      },
      false
    );

    // Set up input tracking for multi-step forms
    if (this.isMultiStep) {
      this.setupInputTracking(form);
    }

    this.log("Initialized");
  }

  setupInputTracking(form) {
    // Track changes for all mapped fields
    Object.keys(this.fieldMapping).forEach((fieldKey) => {
      const selector = this.fieldMapping[fieldKey];

      // Use MutationObserver to detect when fields are added to DOM (for SPA)
      const observer = new MutationObserver(() => {
        const field = form.querySelector(selector);
        if (field && !field.dataset.aiCallingTracked) {
          // Mark as tracked to avoid duplicate listeners
          field.dataset.aiCallingTracked = "true";

          // Add change and input event listeners
          ["change", "input", "blur"].forEach((eventType) => {
            field.addEventListener(eventType, () => {
              this.formState[fieldKey] = field.value.trim();
              this.log(`Field updated: ${fieldKey} =`, this.formState[fieldKey]);
            });
          });

          // Initialize with current value if exists
          if (field.value) {
            this.formState[fieldKey] = field.value.trim();
          }
        }
      });

      // Start observing the form for changes
      observer.observe(form, {
        childList: true,
        subtree: true,
      });

      // Store observer for cleanup
      this.observers.push(observer);

      // Also check if field already exists in DOM
      const existingField = form.querySelector(selector);
      if (existingField && !existingField.dataset.aiCallingTracked) {
        existingField.dataset.aiCallingTracked = "true";

        ["change", "input", "blur"].forEach((eventType) => {
          existingField.addEventListener(eventType, () => {
            this.formState[fieldKey] = existingField.value.trim();
            this.log(`Field updated: ${fieldKey} =`, this.formState[fieldKey]);
          });
        });

        if (existingField.value) {
          this.formState[fieldKey] = existingField.value.trim();
        }
      }
    });
  }

  async handleSubmission(form) {
    try {
      // Extract and validate data
      const formData = this.extractFormData(form);
      this.log("Form data:", formData);
      const { success, errorMessages } = this.validateData(formData);
      if (!success) {
        throw new Error(`Invalid form data: ${errorMessages.join(", ")}`);
      }

      const sessionToken = await this.getSessionToken();
      await this.sendToBackend(formData, sessionToken);
      this.reset();
    } catch (error) {
      this.log("Error:", error);
    }
  }

  async getSessionToken() {
    const response = await fetch(`${this.#AI_CALLING_URL}/api/session-token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        public_api_key: this.publicApiKey,
        domain: window.location.hostname,
      }),
    });

    if (!response.ok) throw new Error("Token generation failed");
    const data = await response.json();
    return data.token;
  }

  validateData(data) {
    // Basic client-side validation to ensure the data is not empty
    // Server must re-validate
    let errorMessages = [];
    if (!data.phone || data.phone.length < 1) {
      errorMessages.push("Phone number is required");
    }
    if (!data.email || data.email.length < 1) {
      errorMessages.push("Email is required");
    }
    if (!data.full_name || data.full_name.length < 1) {
      errorMessages.push("Full name is required");
    }
    if (!data.company_name || data.company_name.length < 1) {
      errorMessages.push("Company name is required");
    }
    if (errorMessages.length > 0) {
      return { success: false, errorMessages: errorMessages };
    }

    return { success: true, errorMessages: [] };
  }

  extractFormData(form) {
    // For multi-step forms, use formState (works for both DOM-rendered and SPA)
    // For simple forms, query DOM directly
    const data = this.isMultiStep
      ? { ...this.formState }
      : {
          company_name: this.getFieldValue(
            form,
            this.fieldMapping.company_name
          ),
          full_name: this.getFieldValue(form, this.fieldMapping.full_name),
          phone: this.getFieldValue(form, this.fieldMapping.phone),
          email: this.getFieldValue(form, this.fieldMapping.email),
        };

    // Sanitize all inputs
    Object.keys(data).forEach((key) => {
      if (typeof data[key] === "string") {
        data[key] = this.sanitize(data[key]);
      }
    });

    return data;
  }

  getFieldValue(form, selector) {
    // Query DOM for field value (used for simple forms)
    const field = form.querySelector(selector);
    return field ? field.value.trim() : "";
  }

  // XSS prevention and input sanitization
  sanitize(input) {
    let sanitized = input;

    // Remove HTML tags and potentially dangerous characters
    sanitized = sanitized
      .replace(/<[^>]*>/g, "") // Remove HTML tags
      .replace(/[<>]/g, "") // Remove remaining angle brackets
      .replace(/javascript:/gi, "") // Remove javascript: protocol
      .replace(/on\w+\s*=/gi, "") // Remove event handlers (onclick=, onload=, etc.)
      .replace(/&lt;/gi, "") // Remove HTML entity for <
      .replace(/&gt;/gi, "") // Remove HTML entity for >
      .replace(/&#/g, "") // Remove HTML entities with numeric codes
      .replace(/\x00/g, ""); // Remove null bytes

    // Remove script-related keywords
    sanitized = sanitized
      .replace(/script/gi, "")
      .replace(/iframe/gi, "")
      .replace(/embed/gi, "")
      .replace(/object/gi, "");

    // Normalize whitespace
    sanitized = sanitized
      .replace(/\s+/g, " ") // Replace multiple spaces with single space
      .trim(); // Trim leading/trailing whitespace

    // Enforce maximum length
    sanitized = sanitized.substring(0, 500);

    return sanitized;
  }

  async sendToBackend(data, token) {
    const response = await fetch(`${this.#AI_CALLING_URL}/api/v1/call`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Session-Token": token,
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(10000), // 10s timeout
    });

    if (!response.ok) {
      throw new Error(`Backend error: ${response.status}`);
    }

    return response.json();
  }

  // Public method: Cleanup and destroy instance (prevent memory leaks)
  reset() {
    // Disconnect all observers
    this.observers.forEach((observer) => observer.disconnect());
    this.observers = [];

    // Clear form state
    this.formState = {
      company_name: "",
      full_name: "",
      phone: "",
      email: "",
    };

    // Re-setup input tracking for multi-step forms
    if (this.isMultiStep) {
      const form = document.querySelector(this.formSelector);
      if (form) {
        // Clear tracked flags
        Object.values(this.fieldMapping).forEach((selector) => {
          const fields = form.querySelectorAll(selector);
          fields.forEach((field) => {
            delete field.dataset.aiCallingTracked;
          });
        });
        
        // Re-setup tracking
        this.setupInputTracking(form);
      }
    }

    this.log("Instance reset");
  }

  log(...args) {
    if (this.debug) {
      console.log("✨ AI Calling -", ...args);
    }
  }

  // Public method: Get current form state
  getFormState() {
    return { ...this.formState };
  }
}

// Export for testing
// export { AICalling };
