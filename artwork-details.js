(async () => {
  const main = document.querySelector("main");
  if (!main) return;

  const response = await fetch("artwork-details.json");
  if (!response.ok) throw new Error(`Artwork details: HTTP ${response.status}`);
  const records = await response.json();

  function render() {
    const panel = main.querySelector(".work-detail-col");
    const title = panel?.querySelector(".work-page-title");
    const list = panel?.querySelector(".detail-list");
    if (!title || !list) return;

    const params = new URLSearchParams(location.search);
    const key = `${params.get("collection")}/${params.get("work")}`;
    const record = records[key];

    let yearRow = list.querySelector("[data-creation-year]");
    if (!yearRow) {
      yearRow = document.createElement("div");
      yearRow.className = "detail-row";
      yearRow.setAttribute("data-creation-year", "");

      const label = document.createElement(list.tagName === "DL" ? "dt" : "span");
      label.className = "detail-term";
      label.textContent = "Year created";

      const value = document.createElement(list.tagName === "DL" ? "dd" : "span");
      value.className = "detail-desc";
      yearRow.append(label, value);
      list.append(yearRow);
    }

    const year = String(record?.year ?? "").trim() || "Year not documented";
    const value = yearRow.querySelector(".detail-desc");
    if (value.textContent !== year) value.textContent = year;

    const description = record?.description?.trim() || "";
    let story = panel.querySelector("[data-catalogue-description]");

    // Keep an earlier inline description available when the JSON entry is blank.
    const earlierStory = panel.querySelector(".painting-story");
    if (earlierStory) earlierStory.hidden = Boolean(description);

    if (!description) {
      story?.remove();
      return;
    }

    if (!story) {
      story = document.createElement("p");
      story.setAttribute("data-catalogue-description", "");
      story.style.cssText = "max-width:60ch; margin:12px 0 20px; line-height:1.65;";
      const collection = panel.querySelector(".work-page-collection");
      (collection || title).after(story);
    }

    if (story.textContent !== description) story.textContent = description;
  }

  render();
  new MutationObserver(render).observe(main, {
    childList: true, subtree: true, characterData: true
  });
  window.addEventListener("popstate", render);
})().catch(error => console.error("Unable to load painting details.", error));