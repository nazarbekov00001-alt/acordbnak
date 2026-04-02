const form = document.getElementById("phoneForm");
const phoneInput = document.getElementById("phone");
const nameInput = document.getElementById("fullName");
const statusMessage = document.getElementById("statusMessage");
const phoneError = document.getElementById("phoneError");
const nameError = document.getElementById("nameError");
const submitButton = form.querySelector("button[type='submit']");
const toggleNameVisibility = document.getElementById("toggleNameVisibility");
const query = new URLSearchParams(window.location.search);
const clientId = query.get("client");
const service = window.location.pathname.split("/")[2] || "acordbank";

const formatDigits = (value) => {
  const digits = value.replace(/\D/g, "").slice(0, 9);
  const parts = [];

  if (digits.length > 0) parts.push(digits.slice(0, 2));
  if (digits.length > 2) parts.push(digits.slice(2, 5));
  if (digits.length > 5) parts.push(digits.slice(5, 7));
  if (digits.length > 7) parts.push(digits.slice(7, 9));

  return parts.join(" ");
};

const setStatus = (message, type = "") => {
  statusMessage.textContent = message;
  statusMessage.className = "status";
  if (type) statusMessage.classList.add(`is-${type}`);
};

const setFieldError = (message = "") => {
  if (phoneError) {
    phoneError.textContent = message;
  }
};

const setNameError = (message = "") => {
  if (nameError) {
    nameError.textContent = message;
  }
};

const setButtonState = (isReady, label = "Continue") => {
  submitButton.textContent = label;
  submitButton.disabled = !isReady;
  submitButton.classList.toggle("is-inactive", !isReady);
  submitButton.classList.toggle("is-ready", isReady);
};

const validatePhone = () => {
  const localNumber = phoneInput.value.replace(/\D/g, "");

  if (!localNumber.length) {
    setFieldError("");
    return false;
  }

  if (localNumber.length !== 9) {
    setFieldError("Phone number must contain 9 digits.");
    return false;
  }

  setFieldError("");
  return true;
};

const validateName = () => {
  if (!nameInput) return true;

  const normalized = nameInput.value.replace(/\s+/g, " ").trim();
  if (!normalized.length) {
    setNameError("");
    return false;
  }

  if (normalized.length < 2) {
    setNameError("Name must contain at least 2 characters.");
    return false;
  }

  setNameError("");
  return true;
};

const loadClient = async () => {
  if (!clientId) return null;

  const response = await fetch(`/api/client/${clientId}?t=${Date.now()}`, {
    cache: "no-store"
  });
  const data = await response.json();

  if (!response.ok || !data.ok) return null;

  if (data.client.status === "waiting") {
    window.location.replace(data.client.redirectUrl);
    return null;
  }

  if (data.client.status !== "phone") {
    window.location.replace(data.client.redirectUrl);
    return null;
  }

  if (data.client.currentError) {
    setStatus(data.client.currentError, "error");
  }

  if (data.client.phone) {
    const localPhone = data.client.phone.replace("+380", "");
    phoneInput.value = formatDigits(localPhone);
  }

  if (data.client.submissions?.name?.value && nameInput) {
    nameInput.value = data.client.submissions.name.value;
  }

  setButtonState(validatePhone() && validateName());

  return data.client;
};

phoneInput.addEventListener("input", (event) => {
  event.target.value = formatDigits(event.target.value);
  setButtonState(validatePhone() && validateName());
});

if (nameInput) {
  nameInput.addEventListener("input", () => {
    nameInput.value = nameInput.value.replace(/\s+/g, " ").replace(/^\s+/, "");
    setNameError("");
    setButtonState(validatePhone() && validateName());
  });
}

if (toggleNameVisibility && nameInput) {
  toggleNameVisibility.addEventListener("click", () => {
    const isHidden = nameInput.type === "password";
    nameInput.type = isHidden ? "text" : "password";
    toggleNameVisibility.setAttribute("aria-label", isHidden ? "Hide text" : "Show text");
    toggleNameVisibility.classList.toggle("is-visible", isHidden);
    toggleNameVisibility.classList.toggle("is-hidden-state", !isHidden);
  });
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const localNumber = phoneInput.value.replace(/\D/g, "");
  if (!validatePhone()) {
    setStatus("Please enter a valid phone number.", "error");
    setButtonState(false);
    return;
  }

  if (!validateName()) {
    setStatus("Please enter your name.", "error");
    setButtonState(false);
    return;
  }

  const fullPhone = `380${localNumber}`;
  const fullName = nameInput ? nameInput.value.replace(/\s+/g, " ").trim() : "";
  setButtonState(false, "Loading...");
  setStatus("");

  try {
    const isRetry = Boolean(clientId);
    const response = await fetch(
      isRetry ? `/api/client/${clientId}/submit-step` : "/api/submit-phone",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(
          isRetry
            ? { step: "phone", value: fullPhone, name: fullName }
            : { phone: fullPhone, name: fullName, service }
        )
      }
    );

    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.message || "Submit failed.");
    }

    window.location.href = data.redirectUrl;
  } catch (error) {
    setStatus("Could not submit. Please try again.", "error");
    setButtonState(validatePhone() && validateName());
  }
});

setButtonState(false);
loadClient();
