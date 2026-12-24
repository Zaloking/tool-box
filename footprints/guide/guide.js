// 사이트(https)에서 열었을 때만 발자취 페이지로 돌아가는 링크를 보여 줘요. 앱 안(file://)에서는 갈 곳이 없어요.
if (/^https?:$/.test(location.protocol)) {
  const back = document.querySelector('.site-back');
  if (back) back.hidden = false;
}

// 왼쪽 차례에서 지금 읽는 곳을 현재 위치 표시처럼 칠하고, 지나온 곳은 방문한 원으로 칠해요.
(() => {
  const links = [...document.querySelectorAll('.trail a[href^="#"]')];
  const sections = links.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
  if (!sections.length || !('IntersectionObserver' in window)) return;

  const visible = new Set();
  const mark = () => {
    // 화면 위쪽에 걸친 구역 중 가장 앞의 것이 지금 읽는 곳이에요.
    let current = sections.find((s) => visible.has(s));
    if (!current) {
      const above = sections.filter((s) => s.getBoundingClientRect().top < window.innerHeight * 0.3);
      current = above[above.length - 1];
    }
    const at = current ? sections.indexOf(current) : -1;
    links.forEach((a, i) => {
      const idx = sections.indexOf(document.getElementById(a.getAttribute('href').slice(1)));
      a.classList.toggle('here', idx === at);
      a.classList.toggle('passed', idx >= 0 && idx < at);
      if (idx === at) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
  };

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
    mark();
  }, { rootMargin: '-15% 0px -70% 0px' });
  sections.forEach((s) => io.observe(s));
  mark();
})();
