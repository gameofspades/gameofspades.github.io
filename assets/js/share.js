(function () {
  var btn = document.getElementById("copyLink");
  if (!btn) return;
  btn.addEventListener("click", function () {
    var url = btn.getAttribute("data-url");
    function done() {
      btn.textContent = "Link copied";
      setTimeout(function () { btn.textContent = "Copy link"; }, 2000);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { window.prompt("Copy this link:", url); });
    } else {
      window.prompt("Copy this link:", url);
    }
  });
})();
