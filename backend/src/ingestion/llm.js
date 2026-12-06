
// Seam: an LLM extractor may replace/augment the rule extractor. Interface: async extract(text,ctx)->schema object|null.
class RuleLLMAdapter{constructor(rule){this.rule=rule;}async extract(text,ctx){return this.rule.extract(text,ctx&&ctx.now);}}
class NullLLM{async extract(){return null;}}
module.exports={RuleLLMAdapter,NullLLM};
