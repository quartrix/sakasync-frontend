// App icons. All come from lucide-react (https://lucide.dev); the named exports
// below keep the names and props the pages already use, so pages need no changes.
import {
  ArrowLeft,
  Bell,
  Bookmark,
  ChevronRight,
  Heart,
  Image,
  Menu,
  Search,
  X,
} from "lucide-react";

const a11y = { "aria-hidden": true };

export const BackIcon = ({ className = "h-4.5 w-4.5" }) => (
  <ArrowLeft className={className} strokeWidth={2} {...a11y} />
);

export const ChevronRightIcon = ({ className = "h-5 w-5 shrink-0" }) => (
  <ChevronRight className={className} strokeWidth={2} {...a11y} />
);

export const CloseIcon = ({ className = "h-5 w-5" }) => (
  <X className={className} strokeWidth={2} {...a11y} />
);

export const MenuIcon = ({ className = "h-6 w-6" }) => (
  <Menu className={className} strokeWidth={2} {...a11y} />
);

export const SearchIcon = ({ className = "h-4.5 w-4.5" }) => (
  <Search className={className} strokeWidth={2} {...a11y} />
);

export const HeartIcon = ({ filled = false, className = "h-4 w-4" }) => (
  <Heart
    className={className}
    strokeWidth={2}
    fill={filled ? "currentColor" : "none"}
    {...a11y}
  />
);

export const ImageIcon = ({ className = "h-8 w-8" }) => (
  <Image className={className} strokeWidth={1.5} {...a11y} />
);

export const BellIcon = ({ className = "h-5 w-5" }) => (
  <Bell className={className} strokeWidth={1.8} {...a11y} />
);

export const BookmarkIcon = ({ className = "h-7 w-7" }) => (
  <Bookmark className={className} strokeWidth={1.8} {...a11y} />
);
