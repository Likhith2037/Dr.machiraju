(function () {
  "use strict";

  var header = document.querySelector(".site-header");
  if (!header) return;

  var widget = document.createElement("div");
  widget.className = "site-search";
  widget.innerHTML =
    '<button class="site-search-toggle" type="button" aria-label="Open search" aria-expanded="false">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="m16 16 5 5"></path></svg>' +
    '</button>' +
    '<div class="site-search-field-wrap">' +
      '<label class="sr-only" for="site-search-input">Search paintings, press and honours</label>' +
      '<input id="site-search-input" class="site-search-input" type="search" placeholder="Search paintings, press &amp; honours…" autocomplete="off" aria-autocomplete="list" aria-controls="site-search-results" aria-expanded="false">' +
      '<div class="site-search-results" id="site-search-results" role="listbox" hidden></div>' +
    '</div>';

  header.appendChild(widget);

  var toggle = widget.querySelector(".site-search-toggle");
  var fieldWrap = widget.querySelector(".site-search-field-wrap");
  var input = widget.querySelector(".site-search-input");
  var results = widget.querySelector(".site-search-results");
  var paintings = [];
  var recognition = [];
  var activeIndex = -1;
  var allMatches = [];
  var ready = false;

  function normalize(value) {
    return String(value || "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function getPaintingNumber(card) {
    /* canonical-search-artwork-number */
    var collectionForNumber = card.dataset.collection || card.dataset.category || '';
    if (collectionForNumber === 'melakarta') {
      window.MachirajuArtworkNumbers.syncCard(card);
      var imageForNumber = card.querySelector('img');
      var printedForSearch = window.MachirajuArtworkNumbers.resolve({
        collectionId: collectionForNumber,
        full: imageForNumber ? imageForNumber.getAttribute('src') : ''
      });
      return printedForSearch === null ? '' : String(printedForSearch);
    }
    var tag = card.querySelector(".art-card-tag");
    var match = tag && tag.textContent.match(/ID\s*#(\d+)/i);
    return match ? match[1] : card.dataset.order || "";
  }

  
  var aiDebounceTimer = null;
  function triggerAISearchFallback(query) {
    if (!paintings.length) return;
    if (!window.MachirajuAISearch) {
      results.innerHTML = '<div class="site-search-empty">Loading Hugging Face AI model...</div>';
      window.addEventListener("machiraju-ai-ready", function () {
        if (input.value.trim() === query) triggerAISearchFallback(query);
      }, { once: true });
      return;
    }
    clearTimeout(aiDebounceTimer);
    results.innerHTML = '<div class="site-search-empty" style="padding:12px 16px;opacity:0.75;">Searching with AI semantic model...</div>';
    aiDebounceTimer = setTimeout(async function () {
      try {
        var matches = await window.MachirajuAISearch.search(query, paintings, 6);
        if (!matches || !matches.length) {
          results.innerHTML = '<div class="site-search-empty">No matches found.</div>';
          return;
        }
        results.innerHTML = '<div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;padding:8px 14px;opacity:0.65;">AI Semantic Matches</div>' +
          matches.map(function (m) {
            var href = m.href || m.url || "artworks.html";
            var title = m.title || "Untitled";
            var sub = m.tag || m.collection || m.category || "";
            return '<a class="site-search-item" href="' + href + '" style="display:block;padding:10px 14px;text-decoration:none;color:inherit;border-top:1px solid rgba(0,0,0,0.06);">' +
              '<div style="font-weight:600;">' + title + '</div>' +
              (sub ? '<div style="font-size:12px;opacity:0.7;">' + sub + '</div>' : '') +
              '</a>';
          }).join("");
      } catch (err) {
        console.warn("AI search fallback error:", err);
        results.innerHTML = '<div class="site-search-empty">No matches found.</div>';
      }
    }, 350);
  }

  function loadPaintings() {
    return fetch("artworks.html")
      .then(function (response) {
        if (!response.ok) throw new Error("Could not load artwork search data.");
        return response.text();
      })
      .then(function (html) {
        var documentNode = new DOMParser().parseFromString(html, "text/html");
        paintings = Array.from(documentNode.querySelectorAll(".art-card")).map(function (card) {
          var title = card.querySelector("h3");
          var tag = card.querySelector(".art-card-tag");
          var collection = card.dataset.collection || card.dataset.category || "";
          var number = getPaintingNumber(card);
          return {
            category: "Paintings",
            title: title ? title.textContent.trim() : "",
            number: number,
            collection: collection,
            href: card.getAttribute("href"),
            searchText: normalize([
              title ? title.textContent : "",
              number,
              collection,
              tag ? tag.textContent : ""
            ].join(" "))
          };
        });
      });
  }

  function loadRecognition() {
    return fetch("recognition.html")
      .then(function (response) {
        if (!response.ok) throw new Error("Could not load recognition search data.");
        return response.text();
      })
      .then(function (html) {
        var match = html.match(/const milestones = (\[[\s\S]*?\n      \]);/);
        if (!match) throw new Error("Recognition search data was not found.");
        var milestones = new Function("return " + match[1])();
        recognition = milestones.map(function (record) {
          return {
            category: "Recognition",
            title: record.title,
            source: record.source,
            year: record.year,
            sentence: record.sentence,
            href: "recognition.html?record=" + encodeURIComponent(record.id),
            searchText: normalize([
              record.title,
              record.source,
              record.year,
              record.sentence
            ].join(" "))
          };
        });
      });
  }

  var pendingIndex;
  function loadIndex() {
    if (ready) return Promise.resolve();
    if (pendingIndex) return pendingIndex;
    pendingIndex = Promise.all([loadPaintings(), loadRecognition()])
      .then(function () { ready = true; })
      .catch(function (error) { console.error(error); })
      .finally(function () { pendingIndex = null; });
    return pendingIndex;
  }

  function matchesFor(query) {
    var normalized = normalize(query);
    var filter = function (item) {
      return !normalized || item.searchText.indexOf(normalized) !== -1;
    };
    return {
      Paintings: paintings.filter(filter),
      Recognition: recognition.filter(filter)
    };
  }

  function closeResults() {
    results.hidden = true;
    input.setAttribute("aria-expanded", "false");
    activeIndex = -1;
  }

  function openMobileSearch() {
    widget.classList.add("is-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Close search");
    input.focus();
  }

  function closeMobileSearch() {
    widget.classList.remove("is-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Open search");
    closeResults();
  }

  function selectResult(item) {
    closeResults();
    window.location.href = item.href;
  }

  function renderResults(query, showAll) {
    var matches = matchesFor(query);
    var groups = ["Paintings", "Recognition"];
    allMatches = [];
    results.innerHTML = "";

    groups.forEach(function (groupName) {
      var groupMatches = matches[groupName];
      if (!groupMatches.length) return;
      var group = document.createElement("section");
      group.className = "site-search-group";
      var heading = document.createElement("h2");
      heading.textContent = groupName;
      group.appendChild(heading);

      groupMatches.forEach(function (item) {
        var option = document.createElement("a");
        option.className = "site-search-result";
        option.href = item.href;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        option.dataset.index = String(allMatches.length);
        option.innerHTML =
          '<span class="site-search-result-title">' + escapeHtml(item.title) + "</span>" +
          '<span class="site-search-result-meta">' +
            escapeHtml(groupName === "Paintings"
              ? "Artwork " + item.number + " · " + item.collection
              : item.year + " · " + item.source) +
          "</span>";
        option.addEventListener("mouseenter", function () {
          setActiveIndex(Number(option.dataset.index));
        });
        option.addEventListener("click", function (event) {
          event.preventDefault();
          selectResult(item);
        });
        group.appendChild(option);
        allMatches.push(item);
      });

      results.appendChild(group);
    });

    if (!allMatches.length) {
      var empty = document.createElement("p");
      empty.className = "site-search-empty";
      empty.textContent = "No matches found.";
      triggerAISearchFallback(input.value.trim());
      results.appendChild(empty);
    }

    activeIndex = -1;
    results.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  function escapeHtml(value) {
    var div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
  }

  function setActiveIndex(index) {
    var options = Array.from(results.querySelectorAll(".site-search-result"));
    if (!options.length) return;
    if (index < 0) {
      activeIndex = index === -1 ? options.length - 1 : (index + options.length) % options.length;
    } else {
      activeIndex = index % options.length;
    }
    options.forEach(function (option, optionIndex) {
      var active = optionIndex === activeIndex;
      option.classList.toggle("is-active", active);
      option.setAttribute("aria-selected", String(active));
    });
    if (options[activeIndex]) options[activeIndex].scrollIntoView({ block: "nearest" });
  }

  toggle.addEventListener("click", function () {
    if (widget.classList.contains("is-open")) {
      closeMobileSearch();
    } else {
      openMobileSearch();
    }
  });

  input.addEventListener("focus", function () {
    loadIndex().then(function () {
      if (input.value.trim()) renderResults(input.value, false);
    });
  });

  input.addEventListener("input", function () {
    loadIndex().then(function () {
      renderResults(input.value, false);
    });
  });

  input.addEventListener("keydown", function (event) {
    var options = Array.from(results.querySelectorAll(".site-search-result"));

    if (event.key === "Escape") {
      event.preventDefault();
      closeResults();
      closeMobileSearch();
      toggle.focus();
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (results.hidden) renderResults(input.value, false);
      setActiveIndex(activeIndex + 1);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex(activeIndex <= 0 ? -1 : activeIndex - 1);
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      if (activeIndex >= 0 && allMatches[activeIndex]) {
        selectResult(allMatches[activeIndex]);
      } else {
        loadIndex().then(function () {
          renderResults(input.value, true);
        });
      }
    }
  });

  document.addEventListener("click", function (event) {
    if (!widget.contains(event.target)) {
      closeResults();
      closeMobileSearch();
    }
  });
  /* defer home and gallery search */
  if (!["", "home.html", "index.html", "gallery.html"].includes(location.pathname.split("/").pop())) loadIndex();
})();
