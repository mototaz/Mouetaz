export default {
  fetch(): Response {
    return new Response("Scheduler skeleton", { status: 404 });
  },
  async scheduled(): Promise<void> {
    // M0 only proves that a local Worker can start; scheduled work arrives in M4.
  },
};
