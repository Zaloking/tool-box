// 소개 페이지의 화면 고르기. 버튼에 data-img(그림 주소), data-alt(그림 설명), data-text(아래 글)를 적는다.
const shot = document.getElementById("shot"), caption = document.getElementById("caption");
const buttons = document.querySelectorAll(".views button");
buttons.forEach((b) => b.addEventListener("click", () => {
  buttons.forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
  shot.src = b.dataset.img;
  shot.alt = b.dataset.alt;
  caption.textContent = b.dataset.text;
}));
