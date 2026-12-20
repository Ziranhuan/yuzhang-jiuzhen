const people = [
  {
    name: "陈守酿",
    role: "陈家作坊",
    stance: "守艺人",
    seal: "酿",
    image: "assets/home-npcs/chen-shoujiao-clean.webp",
    quote: "「守了三十年的米酒作坊，最近第一次开始怀疑：老规矩真的不能改吗？」",
    note: "守艺，也想给徒弟留一张能用的长案。"
  },
  {
    name: "白露",
    role: "发酵工程",
    stance: "返乡学生",
    seal: "露",
    image: "assets/home-npcs/bai-lu-clean.webp",
    quote: "「她在祖传方法旁写下新配方，纸还没来得及藏好。」",
    note: "一边记录新方法，一边追问旧经验从哪里来。"
  },
  {
    name: "顾一夜",
    role: "作坊评估",
    stance: "外来顾问",
    seal: "数",
    image: "assets/home-npcs/gu-yiye-clean.webp",
    quote: "「合作邀请上的数字很漂亮，只有他看见了缺掉的那一行。」",
    note: "把报价单摊开，才看清没写进方案的成本。"
  },
  {
    name: "罗三两",
    role: "三两居",
    stance: "酒馆掌柜",
    seal: "酒",
    image: "assets/home-npcs/luo-sanliang-clean.webp",
    quote: "「三两酒能听完一桩心事，可他今晚偏偏不肯开口。」",
    note: "街坊的来去，都在他的酒馆里留下声音。"
  },
  {
    name: "苏小满",
    role: "酒镇小满",
    stance: "返乡记录者",
    seal: "满",
    image: "assets/home-npcs/su-xiaoman-clean.webp",
    quote: "「她把老酒卖到镇外，也把镇上不肯说的事讲给了所有人。」",
    note: "镜头对准镇外，也记下镇里难以启齿的事。"
  },
  {
    name: "沈来客",
    role: "客栈主理人",
    stance: "返乡青年",
    seal: "灯",
    image: "assets/home-npcs/shen-laike-clean.webp",
    quote: "「守的是一盏客栈的灯，想做的却是一件祖辈从没做过的事。」",
    note: "想留下旧街，也想试着打开一条新路。"
  }
];

const processes = [
  {
    title: "清洗浸泡",
    text: "公开资料把清洗、浸泡列在流程起始。<span class=\"story-echo\">剧情回声（虚构）</span>：作坊门口的米袋与浸泡记录，提示玩家先从日常工序找现场。"
  },
  {
    title: "上甑蒸熟",
    text: "蒸熟是流程中的米饭处理环节，之后还要继续摊凉。<span class=\"story-echo\">剧情回声（虚构）</span>：现场照片与旧课表，帮助玩家核对师徒共用空间。"
  },
  {
    title: "起锅摊凉",
    text: "南昌市公开的南台米酒工艺资料将蒸熟与摊凉列为相连环节。<span class=\"story-echo\">剧情回声（虚构）</span>：周二上午，摊凉竹匾被新址方案里的签到台挤占，成了听证会上要核实的现场问题。"
  },
  {
    title: "拌曲入缸",
    text: "流程继续到拌曲入缸；这里展示的是南台米酒资料所述地方工艺。<span class=\"story-echo\">剧情回声（虚构）</span>：玩家要把观察到的空间安排与工序先后放在一起判断。"
  },
  {
    title: "搭锅发酵",
    text: "公开流程将发酵列为后续环节。具体时长和操作条件需以工艺原始资料及当地实践为准。<span class=\"story-echo\">剧情回声（虚构）</span>：白露下午的去向记录，成为听证前交叉求证的线索。"
  },
  {
    title: "竹篓入缸",
    text: "竹篓入缸是本页所列流程中的独立步骤。页面仅介绍顺序，不把这一地方案例推广为其他酒种的统一做法。<span class=\"story-echo\">剧情回声（虚构）</span>：一件旧器具的摆放位置，关系到新址是否能照常操作。"
  },
  {
    title: "酒体观察",
    text: "观察酒体是流程中的一环，具体判断方法应查阅南台工艺公开资料。<span class=\"story-echo\">剧情回声（虚构）</span>：玩家需要判断，方案里是否给实际操作留下了观察与记录的位置。"
  },
  {
    title: "灌装入坛",
    text: "流程末段记录灌装入坛。不同地方、不同酒种的流程不能直接套用南台米酒的顺序。<span class=\"story-echo\">剧情回声（虚构）</span>：听证会上的最后一道质询，落在谁能继续传授这门手艺。"
  }
];

const gallery = [
  { src: "assets/preview-explore.jpg", fallback: "assets/sim-map.png", label: "实机探索界面", title: "走进现场", caption: "地图、物件与线索笔录" },
  { src: "assets/preview-morning.jpg", fallback: "assets/hero-town-v3.webp", label: "清晨走访画面", title: "晨昏之间", caption: "清晨走访，入夜听证" },
  { src: "assets/preview-hearing.jpg", fallback: "assets/home-npcs/chen-shoujiao-clean.webp", label: "夜间祠堂听证画面", title: "祠堂听证", caption: "物证回应居民质询" },
  { src: "assets/preview-result.jpg", fallback: "assets/core-loop.png", label: "今日镇报与结局成果画面", title: "今日镇报", caption: "决定落纸，留下回声" },
  { src: "assets/preview-mobile.jpg", fallback: "assets/hero-town-v3.webp", label: "手机端响应式画面", title: "随身入镇", caption: "小屏阅读与探索" }
];

const diagrams = {
  core: {
    src: "assets/core-loop.png",
    alt: "豫章酒镇一日核心循环图",
    title: "一日核心循环",
    caption: "走访现场 → 整理物证 → 组合推理 → 夜间听证 → 今日镇报。每次选择都留下可追溯的记录。"
  },
  tech: {
    src: "assets/tech-roadmap.png",
    alt: "豫章酒镇系统技术路线图",
    title: "系统技术架构",
    caption: "浏览器端承载探索、学堂与可视化；Node.js 提供本地服务，文化知识与固定剧情在本地维护。"
  }
};

const personTabs = Array.from(document.querySelectorAll(".person-tab"));
const personPanel = document.querySelector("#person-panel");
const personArt = document.querySelector(".person-art");
let activePerson = 0;

function setImageSource(image, src, fallback, fallbackLabel) {
  image.dataset.primarySrc = src;
  image.dataset.fallbackUsed = "false";
  image.alt = image.dataset.baseAlt || image.alt;
  image.src = src;
  image.onerror = () => {
    if (fallback && image.dataset.fallbackUsed !== "true") {
      image.dataset.fallbackUsed = "true";
      image.alt = fallbackLabel || image.alt;
      const wrap = image.closest(".media-fallback");
      if (wrap) {
        wrap.classList.add("is-surrogate");
        wrap.dataset.fallbackLabel = fallbackLabel || "本地预览素材替代";
      }
      image.src = fallback;
      return;
    }
    image.onerror = null;
    image.classList.add("image-unavailable");
  };
  if (image.complete && image.naturalWidth === 0) image.onerror();
}

document.querySelectorAll("img[data-fallback-src]").forEach((image) => {
  image.dataset.baseAlt = image.alt;
  setImageSource(image, image.getAttribute("src"), image.dataset.fallbackSrc, image.dataset.fallbackLabel);
});

function showPerson(index, focusTab) {
  activePerson = (index + people.length) % people.length;
  const person = people[activePerson];
  personPanel.classList.add("is-changing");
  personTabs.forEach((tab, tabIndex) => {
    const selected = tabIndex === activePerson;
    tab.classList.toggle("is-active", selected);
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focusTab) tab.focus();
  });
  window.setTimeout(() => {
    document.querySelector("#person-name").textContent = person.name;
    document.querySelector("#person-quote").textContent = person.quote;
    document.querySelector("#person-note").textContent = person.note;
    document.querySelector("#person-note-seal").textContent = person.seal;
    document.querySelector("#person-stage-index").textContent = `${String(activePerson + 1).padStart(2, "0")} / 06`;
    document.querySelector("#person-panel").setAttribute("aria-labelledby", `person-tab-${activePerson}`);
    document.querySelector(".person-position").innerHTML = `<span>${person.role}</span><span class="position-rule"></span><span>${person.stance}</span>`;
    personArt.alt = `${person.name}人物立绘`;
    setImageSource(personArt, person.image, null, `${person.name}人物立绘暂不可用`);
    personPanel.classList.remove("is-changing");
  }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 120);
}

personTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => showPerson(index, false));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") showPerson(0, true);
    else if (event.key === "End") showPerson(people.length - 1, true);
    else if (event.key === "ArrowDown" || event.key === "ArrowRight") showPerson(index + 1, true);
    else showPerson(index - 1, true);
  });
});

const processTabs = Array.from(document.querySelectorAll(".process-step"));
function showProcess(index, focusTab) {
  const safeIndex = (index + processes.length) % processes.length;
  processTabs.forEach((tab, tabIndex) => {
    const selected = tabIndex === safeIndex;
    tab.classList.toggle("is-active", selected);
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (selected && focusTab) tab.focus();
  });
  const process = processes[safeIndex];
  document.querySelector("#process-detail-no").textContent = String(safeIndex + 1).padStart(2, "0");
  document.querySelector("#process-detail-title").textContent = process.title;
  document.querySelector("#process-detail-copy").innerHTML = process.text;
}

processTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => showProcess(index, false));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") showProcess(0, true);
    else if (event.key === "End") showProcess(processes.length - 1, true);
    else if (event.key === "ArrowRight") showProcess(index + 1, true);
    else showProcess(index - 1, true);
  });
});

let activeDiagram = "core";
const diagramImage = document.querySelector("#diagram-image");
function showDiagram(key) {
  activeDiagram = key;
  const diagram = diagrams[key];
  document.querySelectorAll(".diagram-tab").forEach((tab) => {
    const selected = tab.dataset.diagram === key;
    tab.classList.toggle("is-active", selected);
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
  setImageSource(diagramImage, diagram.src, null, diagram.alt);
  diagramImage.alt = diagram.alt;
  document.querySelector("#diagram-caption").textContent = diagram.caption;
  document.querySelector(".diagram-open").setAttribute("aria-label", `放大查看${diagram.title}图`);
  document.querySelector("#diagram-dialog-title").textContent = diagram.title;
  document.querySelector("#diagram-dialog-image").src = diagram.src;
  document.querySelector("#diagram-dialog-image").alt = diagram.alt;
}

document.querySelectorAll(".diagram-tab").forEach((tab, index, tabs) => {
  tab.addEventListener("click", () => showDiagram(tab.dataset.diagram));
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    let next = index;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else next = (index + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
    showDiagram(tabs[next].dataset.diagram);
    tabs[next].focus();
  });
});

const galleryDialog = document.querySelector("#gallery-dialog");
const lightboxImage = document.querySelector("#lightbox-image");
let activeGallery = 0;
function renderGallery(index) {
  activeGallery = (index + gallery.length) % gallery.length;
  const item = gallery[activeGallery];
  const lightboxMedia = document.querySelector("#lightbox-media");
  lightboxMedia.classList.remove("is-surrogate");
  lightboxMedia.removeAttribute("data-fallback-label");
  lightboxImage.dataset.baseAlt = item.label;
  setImageSource(lightboxImage, item.src, item.fallback, `实机截图待接入 · 显示相关本地素材`);
  document.querySelector("#lightbox-count").textContent = `画面 ${String(activeGallery + 1).padStart(2, "0")} / 05`;
  document.querySelector("#lightbox-title").textContent = item.title;
  document.querySelector("#lightbox-caption").textContent = `${item.caption} · ${item.label}`;
}

function openGallery(index) {
  renderGallery(index);
  if (!galleryDialog.open) galleryDialog.showModal();
}

document.querySelectorAll("[data-gallery-index]").forEach((button) => {
  button.addEventListener("click", () => openGallery(Number(button.dataset.galleryIndex)));
});
document.querySelector(".lightbox-close").addEventListener("click", () => galleryDialog.close());
document.querySelector(".lightbox-prev").addEventListener("click", () => renderGallery(activeGallery - 1));
document.querySelector(".lightbox-next").addEventListener("click", () => renderGallery(activeGallery + 1));
galleryDialog.addEventListener("click", (event) => {
  if (event.target === galleryDialog) galleryDialog.close();
});
document.addEventListener("keydown", (event) => {
  if (!galleryDialog.open) return;
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    renderGallery(activeGallery - 1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    renderGallery(activeGallery + 1);
  }
});

const diagramDialog = document.querySelector("#diagram-dialog");
document.querySelector(".diagram-open").addEventListener("click", () => {
  const diagram = diagrams[activeDiagram];
  document.querySelector("#diagram-dialog-title").textContent = diagram.title;
  document.querySelector("#diagram-dialog-image").src = diagram.src;
  document.querySelector("#diagram-dialog-image").alt = diagram.alt;
  diagramDialog.showModal();
});
document.querySelector(".diagram-close").addEventListener("click", () => diagramDialog.close());
diagramDialog.addEventListener("click", (event) => {
  if (event.target === diagramDialog) diagramDialog.close();
});

const heroImage = document.querySelector(".hero-bg");
setImageSource(heroImage, "assets/hero-town-v3.webp", "assets/hero-town-v3.png", "夜镇背景图暂不可用");

const revealItems = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -28px 0px" });
  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

document.querySelectorAll("a[href^='#']").forEach((anchor) => {
  anchor.addEventListener("click", (event) => {
    const target = document.querySelector(anchor.getAttribute("href"));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    if (anchor.getAttribute("href") === "#top") window.history.replaceState(null, "", window.location.pathname + window.location.search);
  });
});
