export default {
  fetch(): Response {
    return new Response("Command Centre skeleton — local development only", {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
};
