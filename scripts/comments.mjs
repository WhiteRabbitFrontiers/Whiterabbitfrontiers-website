export function discussion(slug) {
  const lens = slug === 'what-if-you-could-change-the-lens';
  const prompt = lens
    ? 'What’s a tool or discovery that changed what you could perceive? Did it change what you thought was possible?'
    : 'What stood out to you? What would you like to explore further?';
  return `<section id="wrf-discussion" aria-labelledby="wrf-discussion-heading">
<style>
#wrf-discussion{border-top:1px solid #43516d;margin:3rem auto 0;padding:1.25rem 0;max-width:780px;overflow-wrap:anywhere}
#wrf-discussion input,#wrf-discussion textarea{display:block;width:100%;box-sizing:border-box;background:#151d35;color:#f3f6ff;border:1px solid #7885a1;border-radius:.4rem;padding:.65rem;font:inherit;margin:.25rem 0 .75rem}
#wrf-discussion textarea{min-height:7rem;resize:vertical}
#wrf-discussion button{font:inherit;font-weight:bold;background:#b5d3ff;color:#0b1020;border:0;border-radius:.4rem;padding:.6rem .9rem;min-height:44px;cursor:pointer}
#wrf-discussion .wrf-comment{background:#151d35;border-radius:.4rem;padding:1rem;margin:.75rem 0}
#wrf-discussion .wrf-comment p{margin:.35rem 0 0;white-space:pre-wrap}
</style>
<h2 id="wrf-discussion-heading">Join the discussion</h2><p>${prompt}</p>
<form hidden>
<label>Display name <input name="name" maxlength="60" placeholder="Guest"></label>
<label>Comment <textarea name="body" maxlength="2000" required></textarea></label>
<div hidden><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div>
<p>No account needed. Comments appear after approval.</p>
<button type="submit">Submit for review</button>
</form>
<p role="status">Loading discussion…</p>
<div class="wrf-comment-list"></div>
<noscript>Enable JavaScript to read and submit comments.</noscript>
<script>
(() => {
  const section = document.getElementById('wrf-discussion');
  const form = section.querySelector('form');
  const status = section.querySelector('[role=status]');
  const list = section.querySelector('.wrf-comment-list');
  const url = '/api/comments?article=' + encodeURIComponent(${JSON.stringify(slug)});
  fetch(url).then(async response => {
    if (!response.ok) throw new Error();
    const {comments} = await response.json();
    for (const comment of comments) {
      const block = document.createElement('div');
      block.className = 'wrf-comment';
      const name = document.createElement('strong');
      const body = document.createElement('p');
      name.textContent = comment.name;
      body.textContent = comment.body;
      block.append(name, body);
      list.append(block);
    }
    if (!comments.length) list.textContent = 'No comments yet.';
    status.textContent = '';
    form.hidden = false;
  }).catch(() => { status.textContent = 'Discussion is temporarily unavailable.'; });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    status.textContent = 'Submitting…';
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      const result = await response.json();
      if (!response.ok) {
        status.textContent = result.error || 'Could not submit your comment.';
        return;
      }
      form.reset();
      status.textContent = 'Thanks. Your comment is waiting for approval.';
    } catch {
      status.textContent = 'Could not submit your comment. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
})();
</script>
</section>`;
}
