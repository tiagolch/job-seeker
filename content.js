// Retorna a extração diretamente via função executada pelo Scripting API
(() => {
  let empresa = "";
  let cargo = "";

  if (window.location.hostname.includes("linkedin.com")) {
    const companyImg = document.querySelector('img[alt^="Company logo for,"]');
    if (companyImg) {
      empresa = companyImg.alt.replace("Company logo for,", "").trim();
    } else {
      const companyLink = document.querySelector('a[href*="/company/"]');
      if (companyLink) empresa = companyLink.innerText.trim();
    }

    const cargoElement = document.querySelector('.job-details-jobs-unified-top-card__job-title, h1');
    if (cargoElement) {
      cargo = cargoElement.innerText.trim();
    } else {
      const applyLink = document.querySelector('a[href*="/job/"]');
      if (applyLink && applyLink.href) {
        const match = applyLink.href.match(/\/job\/[^\/]+-([^\/\?]+)/);
        if (match && match[1]) cargo = match[1].replace(/-/g, " ");
      }
    }
  }

  if (!cargo) cargo = document.title.split("|")[0].replace("- LinkedIn", "").trim();

  return {
    cargo: cargo,
    empresa: empresa,
    link: window.location.href
  };
})();
