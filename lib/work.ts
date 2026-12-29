import { brand } from "@/lib/brand";

/**
 * The kinds of work shown on the landing page, each with its own colour. They appear as the
 * coloured points beside "Our work"; a kind with no items yet shows as "Coming soon".
 * To add a 2-minute film or a documentation video, add an item below with that format.
 */
export const WORK_KINDS = [
  { format: "Reel", label: "Reels", note: "Short vertical videos", tone: "#f7941d" },
  { format: "Explainer", label: "Explainers", note: "Bangla science, made simple", tone: "#38bdf8" },
  { format: "Podcast", label: "Botcast", note: "Our long-form podcast", tone: "#c2417f" },
  { format: "Film", label: "2-minute films", note: "Robotics stories in two minutes", tone: "#a3e635" },
  { format: "Documentation", label: "Documentation", note: "Rover build and test logs", tone: "#facc15" },
] as const;
export type WorkFormat = (typeof WORK_KINDS)[number]["format"];

export type WorkItem = {
  /** Title as it appears on the thumbnail (Bangla is fine). */
  title: string;
  /** Short English line under the title. */
  subtitle: string;
  format: WorkFormat;
  /** Running time, only when you know it (for example "25:48"). */
  length?: string;
  image: string;
  /** Wide thumbnails (16:9) get a wider card. */
  wide?: boolean;
  /** Link to the video. Paste the video's own URL here; until then it opens the channel. */
  href?: string;
  /** Only add numbers you can see on the platform. */
  views?: string;
};

// Newest or best first. Add, remove or reorder freely.
export const WORK: WorkItem[] = [
  { title: "চোখ নেই, স্পর্শ নেই তবুও robot পারে!", subtitle: "MIT's new research: 73% success in real tests", format: "Explainer", image: "/work/mit-robot-research.jpg" },
  { title: "UMRT Botcast", subtitle: "Season 1 · Episode 1", length: "25:48", format: "Podcast", image: "/work/botcast-s01e01.jpg", wide: true, href: "https://youtu.be/4mfiwKZkBF4" },
  { title: "খুব জোস একটা সেন্সর", subtitle: "The MLX90640 thermal camera sensor", format: "Reel", image: "/work/thermal-camera.jpg", views: "44.4K" },
  { title: "আরডুইনো নাকি ESP32?", subtitle: "Arduino or ESP32: which should you pick?", format: "Reel", image: "/work/arduino-vs-esp32.jpg" },
  { title: "কিভাবে কাজ করে Ultrasonic Sensor?", subtitle: "How an ultrasonic sensor sees with sound", format: "Reel", image: "/work/ultrasonic-sensor.jpg" },
  { title: "GPS কিভাবে কাজ করে?", subtitle: "How GPS finds where you are", format: "Reel", image: "/work/gps.jpg" },
  { title: "সোল্ডারিং না করেই কিভাবে সার্কিট", subtitle: "Building circuits without soldering", format: "Reel", image: "/work/solderless-circuit.jpg" },
  { title: "সাফল্য থেকে শিখতে পারত?", subtitle: "Can robots learn from success?", format: "Explainer", image: "/work/robot-learning.jpg" },
];

export const TOPICS = ["Rover tests", "Botcast", "GPS", "Arduino vs ESP32", "Ultrasonic sensors", "Thermal cameras", "Solderless circuits", "MIT robotics research", "Behind the scenes", "Competition prep"];
