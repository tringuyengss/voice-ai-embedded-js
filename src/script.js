class AICalling {
  // Singleton instance
  static #instance = null;

  #AI_CALLING_URL = "https://voice-ai-console-stg.vercel.app";
  // #AI_CALLING_URL = "https://voice-ai-console-git-feature-gssvoiceai-21-media4u-vercel-team.vercel.app";

  constructor(config) {
    // Return existing instance if already created (Singleton pattern)
    if (AICalling.#instance) {
      console.log("✨ AI Calling - Returning existing instance");
      return AICalling.#instance;
    }

    console.log("✨ AI Calling - Creating new instance");

    this.publicApiKey = config.publicApiKey;
    this.formSelector = config.formSelector;
    this.fieldMapping = config.fieldMapping;
    this.isMultiStep = config.isMultiStep || false;
    this.debug = config.debug || false;

    // Validate fieldMapping
    try {
      this.#validateFieldMapping();
    } catch (error) {
      this.#log("Error validating field mapping:", error);
      return;
    }

    // Store form data across steps (for SPA compatibility)
    // Initialize formState dynamically based on fieldMapping
    this.formState = {};
    Object.keys(this.fieldMapping).forEach((fieldKey) => {
      this.formState[fieldKey] = "";
    });

    // Store observers for cleanup
    this.observers = [];

    // Store this instance
    AICalling.#instance = this;

    this.init();
  }

  async init() {
    this.#log(`Initializing AI Calling with form selector: ${this.formSelector}`);
    
    // Try to find the form with retry mechanism
    const form = await this.#queryFormWithRetry(this.formSelector, 5, 200);
    if (!form) {
      this.#log(`Cannot find form with selector: ${this.formSelector} after 5 attempts`);
      return;
    }

    // Listen for form submission
    form.addEventListener(
      "submit",
      async () => {
        this.#log("Form submitted");
        // Don't prevent default - let normal submission proceed
        await this.#handleSubmission(form);
      },
      false
    );

    // Set up input tracking for multi-step forms
    if (this.isMultiStep) {
      this.#log("Setting up input tracking for multi-step form");
      this.#setupInputTracking(form);
    }

    this.#log("Initialized");
  }

  // Helper method: Query form with retry mechanism
  async #queryFormWithRetry(selector, maxAttempts = 5, delayMs = 200) {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      this.#log(`Attempting to find form (attempt ${attempt}/${maxAttempts})`);
      const form = document.querySelector(selector);
      
      if (form) {
        this.#log(`Form found on attempt ${attempt}`);
        return form;
      }
      
      // If not found and not the last attempt, wait before retrying
      if (attempt < maxAttempts) {
        this.#log(`Form not found, waiting ${delayMs}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }
    
    // Form not found after all attempts
    return null;
  }

  // Public method: Get current form state
  getFormState() {
    return { ...this.formState };
  }

  #validateFieldMapping() {
    // Only phone field is required
    if (!this.fieldMapping.phone) {
      throw new Error("Missing required field in fieldMapping: phone");
    }

    // Count total fields
    const totalFields = Object.keys(this.fieldMapping).length;

    // Limit to maximum 11 fields (1 required phone + max 10 optional)
    if (totalFields > 11) {
      throw new Error(
        `Too many fields. Maximum 11 fields allowed (1 required phone + 10 optional fields). You have ${totalFields} fields.`
      );
    }

    this.#log(`Validated ${totalFields} fields (${totalFields - 1} optional)`);
  }

  #setupInputTracking(form) {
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
              this.#log(
                `Field updated: ${fieldKey} =`,
                this.formState[fieldKey]
              );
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
            this.#log(`Field updated: ${fieldKey} =`, this.formState[fieldKey]);
          });
        });

        if (existingField.value) {
          this.formState[fieldKey] = existingField.value.trim();
        }
      }
    });
  }

  async #handleSubmission(form) {
    try {
      // Extract and validate data
      const formData = this.#extractFormData(form);
      this.#log("Form data:", formData);
      const { success, errorMessages } = this.#validateData(formData);
      if (!success) {
        throw new Error(`Invalid form data: ${errorMessages.join(", ")}`);
      }

      const sessionToken = await this.#getSessionToken();
      await this.#sendToBackend(formData, sessionToken);
    } catch (error) {
      this.#log("Error:", error);
    }
  }

  #validateData(data) {
    // Basic client-side validation to ensure the data is not empty
    // Server must re-validate
    // Only phone field is required
    let errorMessages = [];
    if (!data.phone || data.phone.length < 1) {
      errorMessages.push("Phone number is required");
    }
    if (errorMessages.length > 0) {
      return { success: false, errorMessages: errorMessages };
    }

    return { success: true, errorMessages: [] };
  }

  #extractFormData(form) {
    // For multi-step forms, use formState (works for both DOM-rendered and SPA)
    // For simple forms, query DOM directly
    const data = this.isMultiStep
      ? { ...this.formState }
      : Object.keys(this.fieldMapping).reduce((acc, fieldKey) => {
          acc[fieldKey] = this.#getFieldValue(
            form,
            this.fieldMapping[fieldKey]
          );
          return acc;
        }, {});

    // Sanitize all inputs
    Object.keys(data).forEach((key) => {
      if (typeof data[key] === "string") {
        data[key] = this.#sanitize(data[key]);
      }
    });

    return data;
  }

  #getFieldValue(form, selector) {
    // Query DOM for field value (used for simple forms)
    const field = form.querySelector(selector);
    return field ? field.value.trim() : "";
  }

  // XSS prevention and input sanitization
  #sanitize(input) {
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

  async #getSessionToken() {
    const response = await fetch(
      `${this.#AI_CALLING_URL}/api/v1/session-token`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Public-API-Key": this.publicApiKey,
        },
      }
    );

    const result = await response.json();
    if (!response.ok)
      throw new Error(`Token generation failed: ${result.error}`);

    this.#log("Token generated");

    return result.token;
  }

  async #sendToBackend(data, token) {
    const response = await fetch(`${this.#AI_CALLING_URL}/api/v1/call`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Session-Token": token,
      },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(10000), // 10s timeout
    });

    const result = await response.json();
    if (!response.ok) throw new Error(`Backend error: ${result.error}`);

    this.#log("Data sent to backend");

    return result;
  }

  #log(...args) {
    if (this.debug) {
      console.log("✨ AI Calling -", ...args);
    }
  }
}
