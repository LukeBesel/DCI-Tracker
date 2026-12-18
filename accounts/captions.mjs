// Accept only known score report keys inside the private bucket.
export function validReport(path) {
  return typeof path === "string" && (path === "caption_titles.json" ||
    /^(?:(?:wgi\/)?(?:captions|judges)|recaps)\/(?:index|[12]\d{3})\.json$/.test(path));
}
