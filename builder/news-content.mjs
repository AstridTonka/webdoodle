// Section scans must include article layouts without adding articles to the page menu.
// Only the editor and portable project files need draft and template assets.
export function contentPages(project, includeDrafts = false, includeTemplate = false) {
  const posts = Array.isArray(project.news?.posts) ? project.news.posts : [];
  const layouts = posts.filter(post => Array.isArray(post?.sections) && (includeDrafts || post.status === 'published'));
  if (includeTemplate && Array.isArray(project.news?.template?.sections)) layouts.push(project.news.template);
  return layouts.length ? [...project.pages, ...layouts] : project.pages;
}

export function contentProject(project, current) {
  const pages = contentPages(project);
  if (current?.newsPage?.preview && current.sections.length && !pages.some(p => p.sections === current.sections))
    return {...project, pages: [...pages, current]};
  return pages === project.pages ? project : {...project, pages};
}
