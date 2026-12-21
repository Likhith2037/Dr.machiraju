(() => {
  if (new URLSearchParams(location.search).get("collection") !== "endaro") return;

  const pictures = [{"src":"assets/img/endaro-mahanubhavulu/GEETHANJALI.jpg","title":"GEETHANJALI"},{"src":"assets/img/endaro-mahanubhavulu/IMG_7224.jpg","title":"IMG_7224"},{"src":"assets/img/endaro-mahanubhavulu/IMG_7629.jpg","title":"IMG_7629"},{"src":"assets/img/endaro-mahanubhavulu/IMG_7765.jpg","title":"IMG_7765"},{"src":"assets/img/endaro-mahanubhavulu/IMG_7846.jpg","title":"IMG_7846"},{"src":"assets/img/endaro-mahanubhavulu/IMG_7853.jpg","title":"IMG_7853"},{"src":"assets/img/endaro-mahanubhavulu/IMG_7855.jpg","title":"IMG_7855"},{"src":"assets/img/endaro-mahanubhavulu/KHALIL_ZIBRAN.jpg","title":"KHALIL_ZIBRAN"},{"src":"assets/img/endaro-mahanubhavulu/NEHRU_IN_VARIOUS_MOODS.jpg","title":"NEHRU_IN_VARIOUS_MOODS"}];

  function render() {
    let main = document.querySelector("main, [role='main']");
    if (!main) {
      main = document.createElement("main");
      const header = document.querySelector("header");
      if (header) header.after(main);
      else document.body.prepend(main);

      document.querySelectorAll(".art-card").forEach(card => {
        card.hidden = true;
      });
    }

    main.replaceChildren();

    const style = document.createElement("style");
    style.textContent = `
      #endaro-local-gallery {
        max-width:1400px; margin:40px auto; padding:24px;
        color:#241c30; font-family:Georgia,serif;
      }
      #endaro-local-gallery h1 {font-size:38px; margin-bottom:12px}
      #endaro-local-grid {
        display:grid;
        grid-template-columns:repeat(auto-fit,minmax(240px,1fr));
        gap:24px; margin-top:30px;
      }
      #endaro-local-grid a {
        display:block; color:inherit; text-decoration:none;
        border:1px solid #ddd; border-radius:14px;
        padding:14px; background:#fff;
      }
      #endaro-local-grid img {
        display:block; width:100%; height:360px;
        object-fit:contain; background:#f4f1eb;
      }
      #endaro-local-grid p {overflow-wrap:anywhere}
    `;
    document.head.append(style);

    const section = document.createElement("section");
    section.id = "endaro-local-gallery";

    const heading = document.createElement("h1");
    heading.textContent = "Endaro Mahanubhavulu";

    const count = document.createElement("p");
    count.textContent = `${pictures.length} pictures. Select a picture to open the full image.`;

    const grid = document.createElement("div");
    grid.id = "endaro-local-grid";

    for (const picture of pictures) {
      const card = document.createElement("a");
      card.href = picture.src;
      card.target = "_blank";
      card.rel = "noopener";

      const image = document.createElement("img");
      image.src = picture.src;
      image.alt = picture.title;
      image.loading = "lazy";

      const caption = document.createElement("p");
      caption.textContent = picture.title;

      image.addEventListener("error", () => {
        caption.textContent = `${picture.title} — image could not load`;
      });

      card.append(image, caption);
      grid.append(card);
    }

    section.append(heading, count, grid);
    main.append(section);
  }

  if (document.readyState === "complete") render();
  else window.addEventListener("load", render, {once:true});
})();