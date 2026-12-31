import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest { return { name:"Our 2027", short_name:"Our 2027", description:"A private space for your goals, reflections and life together.", start_url:"/", display:"standalone", background_color:"#f7f7f5", theme_color:"#f7f7f5", icons:[] }; }
