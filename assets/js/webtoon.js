// 웹툰 데이터. 이 사이트의 메뉴에는 회차가 등록된 뒤에 웹툰을 넣는다(site.js 의 NAV).
// episodes 가 비어 있으면 웹툰 페이지는 "준비 중" 화면만 보여 준다.
// 회차를 넣을 때는 title, genre, schedule, intro, cover 를 채운다.
// cover 와 thumb 는 16:9 그림 경로, cuts 는 세로로 이어 붙일 컷 그림 경로 목록이다.
//   { no: 1, title: "회차 제목", date: "2026.01.01", thumb: "assets/img/webtoon/ep1-thumb.webp", cuts: ["assets/img/webtoon/ep1-1.webp"] }
window.WEBTOON = {
  title: "",
  genre: "",
  schedule: "",
  intro: "",
  cover: "",
  episodes: [],
};
