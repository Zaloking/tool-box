// 받기 버튼을 GitHub 릴리스의 가장 새 판으로 바꾼다.
// <a class="get" data-repo="계정/저장소" data-tag="판 태그 앞부분" data-file="파일 이름 끝">
// 못 불러오면 HTML에 적어 둔 링크와 판 번호가 그대로 남는다.
(async () => {
  const links = [...document.querySelectorAll("a[data-repo]")];
  const size = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)}GB` : `${Math.round(n / 1048576)}MB`);
  const newer = (a, b) => a.reduce((r, v, i) => r || v - b[i], 0);

  for (const repo of new Set(links.map((a) => a.dataset.repo))) {
    try {
      const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=50`);
      if (!res.ok) continue;
      const releases = (await res.json()).filter((r) => !r.draft && !r.prerelease);
      for (const a of links.filter((l) => l.dataset.repo === repo)) {
        let best = null;
        for (const r of releases) {
          const rest = r.tag_name.startsWith(a.dataset.tag) ? r.tag_name.slice(a.dataset.tag.length) : "";
          if (!/^\d+\.\d+\.\d+$/.test(rest)) continue;
          const file = r.assets.find((f) => f.state === "uploaded" && f.name.endsWith(a.dataset.file));
          const version = rest.split(".").map(Number);
          if (file && (!best || newer(version, best.version) > 0)) best = { version, file };
        }
        if (!best) continue;
        a.href = best.file.browser_download_url;
        a.querySelector("span").textContent = `${best.version.join(".")}, 약 ${size(best.file.size)}`;
      }
    } catch { /* 적어 둔 링크를 그대로 쓴다 */ }
  }
})();
