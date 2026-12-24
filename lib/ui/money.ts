const whole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const short = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

/** ₹1,84,500 */
export const formatRupees = (value: number) => whole.format(value);

/** ₹950, ₹7.65K, ₹7.06L: for a figure beside a chart, where the full one does not fit. */
export const shortRupees = (value: number) => `₹${short.format(value)}`;

/** 950, 7.7K, 1.8L, 2.4Cr: for the small figures under a chart. No ₹ sign. */
export const compactRupees = (value: number) => compact.format(value);
