## Authentication Scheme
The host website must use the ai Calling's user console to get its public API key and register its domains.
This public API key is then included in the embedded script on their site.
When the form is submitted, the script combines the current domain and API key to request a short-lived authentication token, which is then used to authenticate with our API endpoint.

## Backend

**Public API Endpoints:**
- `/api/v1/session-token`: Accepts a public API key and the host website's registered domain. If both are valid, returns a short-lived authentication token.
- `/api/v1/call`: Accepts a short-lived token, the website's domain and form data. If the token is valid and the domain is registered, parses and validates the form data then initiate an auto call.

**Internal API:**
- Allows registration of host website's domains.

**Database**
- Update the schema to store each organization's public API key, registered domains and authentication tokens.

## Frontend (voice-ai-console)
- Includes a page where organizations can generate public API keys and register their website domains.

## Client-Side Script
- Allows specifying the form selector
- Allows custom mapping of form fields
- Sanitizes inputs to prevent XSS attacks
- Collects and extracts form data
- Obtains a short-lived authentication token on form submission
- Submits the data to `/api/v1/call`

## Estimated timeline

| Date             | Task(s)                       | Estimated Hours |
| ---------------- | ----------------------------- | --------------- |
| **Oct 8, 2025**  | - Implementation plan         | 3.5             |
|                  | - Client-side script          | 4.5             |
| **Oct 9, 2025**  | - Client-side script          | 4               |
|                  | - Backend                     | 4               |
| **Oct 10, 2025** | - Backend                     | 4               |
|                  | - Frontend (voice-ai-console) | 4               |
| **Oct 13, 2025** | - Frontend (voice-ai-console) | 4               |
|                  | - Testing                     | 4               |

Total: 32 hours
Due date: End of Oct 13, 2025
