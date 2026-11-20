// MIT; Copyright (c) 2026 Gabe and contributors. See LICENSE.
// API 1 handlers share the host SDK and Rapid-MLX Chat Completions transport.
async function complete(messages, config, ctx, translationInput) {
  if (!config.baseUrl) throw new Error("Configure the API base URL.");
  var auth = { type: "bearer", secret: ctx.secrets.ref("apiKey") };
  var model = (config.model || "").trim();
  if (!model) {
    var catalog = await ctx.http.request({
      url: config.baseUrl.replace(/\/+$/, "") + "/models",
      method: "GET",
      responseType: "text",
      auth: auth,
    });
    var models = JSON.parse(catalog.body).data;
    model = models && models[0] && models[0].id;
    if (!model)
      throw new Error("No models returned by Rapid-MLX. Select a model ID.");
  }
  var request = ctx.helpers.openai.chatCompletions.buildRequest({
    baseUrl: config.baseUrl,
    model: model,
    messages: messages,
    stream: Boolean(ctx.options && ctx.options.streaming),
    enable_thinking: false,
    chat_template_kwargs: { enable_thinking: false },
    max_tokens: config.maxTokens || 4096,
    ...(typeof config.temperature === "number"
      ? { temperature: config.temperature }
      : {}),
    auth: auth,
  });
  if (!(ctx.options && ctx.options.streaming)) {
    var response = await ctx.http.request(request);
    return ctx.helpers.openai.chatCompletions.parseResponse(response);
  }
  var parser = ctx.helpers.openai.chatCompletions.createStreamParser();
  var translation = translationInput
    ? await ctx.helpers.translation.createStreamParser(translationInput)
    : null;
  for await (var frame of ctx.http.stream(request)) {
    if (frame.type !== "sse") continue;
    for (var event of parser.push(frame.data)) {
      if (translation) {
        if (event.type === "text.delta")
          for (var item of translation.push(event.text)) await ctx.emit(item);
      } else await ctx.emit(event);
    }
  }
  // Both the SSE terminal frame and every expected translation ID must be present.
  var result = parser.finish();
  return translation ? translation.finish() : result;
}

exports.chat = async function (input, config, ctx) {
  return complete(input.messages, config, ctx);
};

exports.translate = async function (input, config, ctx) {
  var messages = ctx.helpers.translation.buildMessages(input);
  var result = await complete(
    messages,
    Object.assign({}, config, { temperature: config.translationTemperature }),
    ctx,
    input,
  );
  // The host validates IDs and restores input order.
  if (ctx.options && ctx.options.streaming) return result;
  return ctx.helpers.translation.parseResult(result.text, input);
};

exports.dictionary = async function (input, config, ctx) {
  var messages = ctx.helpers.textTasks.buildMessages("dictionary", input);
  var result = await complete(messages, config, ctx);
  return ctx.helpers.textTasks.parseResult("dictionary", result.text, input);
};

exports.segmentSubtitle = async function (input, config, ctx) {
  if (ctx.options && ctx.options.streaming)
    throw new Error("Subtitle segmentation requires a complete response.");
  var messages = ctx.helpers.textTasks.buildMessages("segmentSubtitle", input);
  var result = await complete(messages, config, ctx);
  return ctx.helpers.textTasks.parseResult(
    "segmentSubtitle",
    result.text,
    input,
  );
};
