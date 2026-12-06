
// Pluggable OCR interface: {recognize(buffer)->Promise<string>}. Test impl treats buffer as utf8 text (fixture screenshots carry embedded text layer).
class TextOCR{async recognize(buf){return Buffer.isBuffer(buf)?buf.toString('utf8'):String(buf);}}
class NullOCR{async recognize(){throw new Error('OCR not configured');}}
module.exports={TextOCR,NullOCR};
