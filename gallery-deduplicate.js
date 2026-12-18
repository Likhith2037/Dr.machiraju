(() => {
  let scheduled = false;

  function imageKey(img) {
    const source = img.getAttribute("data-src") ||
                   img.getAttribute("src") ||
                   img.currentSrc;
    if (!source || /^(data:|blob:)/i.test(source)) return null;

    try {
      const url = new URL(source, document.baseURI);
      // Treat WordPress image proxy URLs as their original image.
      if (/^i\d+\.wp\.com$/i.test(url.hostname)) {
        return decodeURIComponent(url.pathname).replace(/^\/+/, "");
      }
      url.hash = "";
      // Ignore resizing parameters, keeping other query parameters.
      ["fit", "resize", "w", "h", "width", "height", "ssl"].forEach(
        key => url.searchParams.delete(key)
      );
      return url.host + decodeURIComponent(url.pathname) + url.search;
    } catch {
      return source;
    }
  }

  function removeDuplicates() {
    scheduled = false;
    const seen = new Set();

    document.querySelectorAll(".art-card").forEach(card => {
      // Restore cards hidden by this script before recalculating.
      if (card.dataset.galleryDuplicate === "true") {
        card.style.display = card.dataset.previousDisplay || "";
        delete card.dataset.galleryDuplicate;
      }

      // Ignore cards hidden by the collection filter.
      if (!card.getClientRects().length ||
          getComputedStyle(card).visibility === "hidden") return;

      const img = card.querySelector("img");
      const key = img && imageKey(img);
      if (!key) return;

      if (seen.has(key)) {
        card.dataset.previousDisplay = card.style.display;
        card.dataset.galleryDuplicate = "true";
        card.style.display = "none";
      } else {
        seen.add(key);
      }
    });
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(removeDuplicates);
  }

  function start() {
    const observer = new MutationObserver(records => {
      if (records.some(record =>
        record.type === "childList" ||
        record.attributeName === "src" ||
        record.attributeName === "data-src" ||
        record.attributeName === "class" ||
        record.attributeName === "hidden"
      )) schedule();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["src", "data-src", "class", "hidden"]
    });

    document.addEventListener("click", schedule);
    document.addEventListener("change", schedule);
    window.addEventListener("load", schedule);
    schedule();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, {once:true});
  } else {
    start();
  }
})();