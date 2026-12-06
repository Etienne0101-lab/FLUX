
function redact(text){return String(text).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g,'[email]').replace(/(\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}/g,'[phone]').replace(/\b\d{3}-\d{2}-\d{4}\b/g,'[ssn]');}
const hasPII=t=>redact(t)!==String(t);
module.exports={redact,hasPII};
