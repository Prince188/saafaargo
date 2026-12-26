/**
 * Injects Cloudinary `f_auto,q_auto` transformations so supported browsers
 * automatically receive WebP/AVIF at optimal compression.
 */
export function optimizeImageUrl(url, width) {
    if (!url || typeof url !== "string") return url;
    if (!url.includes("res.cloudinary.com") || !url.includes("/upload/")) return url;
    if (url.includes("f_auto")) return url;

    const transforms = ["f_auto", "q_auto"];
    if (width) transforms.push(`w_${width}`, "c_limit");
    return url.replace("/upload/", `/upload/${transforms.join(",")}/`);
}
