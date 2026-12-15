export default {
  fetch(): Response {
    return new Response("Portfolio skeleton — M0 sample environment", {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
};
