CadAuth.finish().catch(() => {
  document.getElementById("result").textContent = "Sign-in canceled or expired. Please start again in this tab.";
  document.getElementById("back").hidden = false;
});
