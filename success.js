const title = document.querySelector("#success-title");
const message = document.querySelector("#success-message");
const sessionId = new URLSearchParams(window.location.search).get("session_id");

async function verifyCheckout() {
  if (!sessionId) {
    title.textContent = "We couldn't verify this checkout.";
    message.textContent = "Return to the catalog to choose a product or plan.";
    return;
  }

  try {
    const response = await fetch(`/api/checkout-session?session_id=${encodeURIComponent(sessionId)}`, {
      headers: { Accept: "application/json" },
    });
    const result = await response.json();
    if (!response.ok) throw new Error("Checkout status could not be verified.");

    if (result.status === "paid") {
      title.textContent = "Thank you for choosing us.";
      message.textContent = "Your payment is confirmed. Thank you for your purchase.";
    } else if (result.status === "processing") {
      title.textContent = "Your payment is processing.";
      message.textContent = "Your checkout is complete. Payment confirmation may take a little while.";
    } else {
      title.textContent = "This checkout isn't complete yet.";
      message.textContent = "Return to the catalog to try again, or continue your checkout if it is still open.";
    }
  } catch {
    title.textContent = "We couldn't verify this checkout.";
    message.textContent = "Please try again shortly, or return to the catalog.";
  }
}

verifyCheckout();
