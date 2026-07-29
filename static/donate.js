const form = document.querySelector("#donate-form");

function showError(code) {
  const el = document.querySelector("#error");
  el.hidden = false;
  el.textContent = `Something went wrong (${code}). Please try again.`;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    amount: document.querySelector("#amount").value,
    currency: document.querySelector("#currency").value,
    interval: document.querySelector("input[name=interval]:checked").value,
    email: document.querySelector("#email").value,
  };
  const res = await fetch("/api/donations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (res.ok) {
    window.location.href = `/thanks?id=${data.id}`;
  } else {
    showError(data.error);
  }
});
