"use client";
import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";

export default function ScrollMotion() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger, ScrollSmoother, ScrollToPlugin);
    const media = gsap.matchMedia();
    media.add(
      "(prefers-reduced-motion: no-preference) and (pointer:fine) and (min-width:951px)",
      () => {
        const root = document.documentElement;
        root.classList.add("smoothPage");
        const smoother = ScrollSmoother.create({
          wrapper: "#scroll-frame",
          content: "#scroll-page",
          smooth: 0.65,
        });
        const observer = new ResizeObserver(() => ScrollTrigger.refresh());
        observer.observe(document.getElementById("scroll-page")!);
        return () => {
          observer.disconnect();
          smoother.kill();
          root.classList.remove("smoothPage");
        };
      },
    );
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const root = document.documentElement;
      root.classList.add("scrollMotion");
      const anchor = (event: MouseEvent) => {
        if (
          event.defaultPrevented ||
          event.button ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey
        )
          return;
        const link = (event.target as Element).closest<HTMLAnchorElement>(
          'a[href^="#"]',
        );
        if (!link?.hash) return;
        const target = document.getElementById(link.hash.slice(1));
        if (!target) return;
        event.preventDefault();
        const smoother = ScrollSmoother.get();
        const y =
          link.hash === "#top"
            ? 0
            : Math.max(
                0,
                (smoother
                  ? target.getBoundingClientRect().top + smoother.scrollTop()
                  : target.getBoundingClientRect().top + window.scrollY) -
                  document.querySelector("header")!.offsetHeight -
                  12,
              );
        if (location.hash !== link.hash) history.pushState(null, "", link.hash);
        if (smoother) {
          smoother.scrollTo(y, true);
          return;
        }
        gsap.to(window, {
          scrollTo: { y, autoKill: true },
          overwrite: "auto",
          duration: 0.72,
          ease: "power2.inOut",
        });
      };
      document.addEventListener("click", anchor);
      for (const section of document.querySelectorAll("main section")) {
        const elements = section.querySelectorAll(
          "h2:not(dialog h2), .cards article, .steps li, .fit article, details",
        );
        elements.forEach((el, i) =>
          gsap.from(el, {
            y: 20,
            opacity: 0,
            duration: 0.65,
            delay: Math.min(i, 3) * 0.055,
            ease: "power3.out",
            clearProps: "transform,opacity",
            scrollTrigger: { trigger: el, start: "top 96%", once: true },
          }),
        );
      }
      gsap.to(".hero__bg", {
        yPercent: -12,
        scrollTrigger: {
          trigger: ".hero",
          start: "top top",
          end: "bottom top",
          scrub: true,
        },
        ease: "none",
      });
      return () => {
        document.removeEventListener("click", anchor);
        root.classList.remove("scrollMotion");
      };
    });
    return () => media.revert();
  }, []);
  return null;
}
