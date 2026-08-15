/* SCROLL */
gsap.registerPlugin(ScrollTrigger);
const pageContainer = document.querySelector('.scroll-container');

/* PARALLAX2 LAYER ELEMENTS - Define early so they're available for initialization */
const backgroundLayer = document.getElementById('background-new');
const peopleLayer = document.getElementById('people-new');
const jimmyLayer = document.getElementById('jimmy-new');
const moneyLayer = document.getElementById('money-new');

/* SMOOTH SCROLL */
const scroller = new LocomotiveScroll({
    el: pageContainer,
    smooth: true,
    multiplier: 1.0,
    scrollFromAnywhere: true,
    getDirection: true,
    reloadOnContextChange: true,
    smartphone: {
        smooth: true,
        lerp: 0.4,
        multiplier: 3.5,
        breakpoint: 0
    },
    tablet: {
        smooth: true,
        lerp: 0.35,
        multiplier: 2.5,
        breakpoint: 0
    }
});

// Make scroller globally accessible for hero parallax
window.scroller = scroller;

ScrollTrigger.scrollerProxy(pageContainer, {
  scrollTop(value) {
    return arguments.length ? scroller.scrollTo(value, 0, 0) : scroller.scroll.instance.scroll.y;
  }, getBoundingClientRect() {
    return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
  },
  pinType: pageContainer.style.transform ? 'transform' : 'fixed'
});

/* PRELOAD ALL IMAGES THEN UPDATE SCROLLER */
imagesLoaded(pageContainer, { background: true }, function () {

    scroller.on('scroll', ScrollTrigger.update);

    ScrollTrigger.addEventListener('refresh', () => scroller.update());
    ScrollTrigger.refresh();

    /* COUNTING ANIMATION - After ScrollTrigger is ready */
    function animateNumbers() {
        $('.shuffle-text').each(function(index) {
                var $this = $(this);
                var targetText = String($this.data('text') || $this.text()).trim();
                var finalValue = targetText;

                // Determine the target number and format based on data-text attribute
                var targetNumber = 0;
                var prefix = '';
                var suffix = '';
                var isPlusTen = false;

                if (targetText === '1K') {
                    targetNumber = 1000;
                    finalValue = '1K';
                } else if (targetText === '200' || parseInt(targetText) === 200) {
                    targetNumber = 200;
                    finalValue = '200';
                } else if (targetText === '$5M') {
                    targetNumber = 5;
                    prefix = '$';
                    suffix = 'M';
                } else if (targetText === '+$10M') {
                    targetNumber = 10;
                    prefix = '+$';
                    suffix = 'M';
                    isPlusTen = true;
                }

                // Animate the counting
                setTimeout(function() {
                    var currentNumber = 0;
                    var increment = targetNumber / 30; // 30 steps
                    var timer = setInterval(function() {
                        currentNumber += increment;
                        if (currentNumber >= targetNumber) {
                            currentNumber = targetNumber;
                            clearInterval(timer);
                            // For +$10M, preserve the HTML structure with small plus
                            if (isPlusTen) {
                                $this.html('<span class="plus-sign">+</span>$10M');
                            } else {
                                $this.text(finalValue); // Set final text with original format
                            }
                        } else {
                            if (targetText === '1K' || targetText === '200') {
                                $this.text(Math.floor(currentNumber));
                            } else if (isPlusTen) {
                                // For +$10M animation, keep the plus small
                                $this.html('<span class="plus-sign">+</span>$' + currentNumber.toFixed(1) + suffix);
                            } else {
                                $this.text(prefix + currentNumber.toFixed(1) + suffix);
                            }
                        }
                    }, 30); // Update every 30ms
                }, index * 300 + 100); // Stagger animations
        });
    }

    ScrollTrigger.create({
        trigger: '.goalsContainer',
        scroller: '.scroll-container',
        start: 'top 80%',
        once: true,
        onEnter: animateNumbers,
        onRefresh: function(self) {
            // If already in view on page load, add delay to ensure page is visible
            if (self.isActive) {
                setTimeout(function() {
                    animateNumbers();
                }, 500);
            }
        }
    });

    // Initialize parallax layers after images are loaded
    if (typeof updateParallaxLayers === 'function') {
        updateParallaxLayers(0);
    }

});

/* PARALLAX IMAGES */
function initImageParallax() {

    gsap.utils.toArray('.is-parallax').forEach(section => {

        const image = section.querySelector('img');

        gsap.to(image, {
            scaleX: 1.1,
            scaleY:1.1,
            ease: 'expo.inOut',
            scrollTrigger: {
                trigger: section,
                scroller: '.scroll-container',
                start: 'top bottom',
                scrub: true
            }
        });

    });
    
}

/* PARALLAX BACKGROUND IMAGES */
var $el = $('.parallaxBG');

$(window).on('scroll', function() {

    var scrollPos = $(window).scrollTop();

    $el.css({
        'background-position':'50% ' + (.05*scrollPos)+'%'
    });

});

/* ANIM AD */
const addiv = document.querySelector('.addivBg');

scroller.on('scroll', (obj) => {
  const scrollY = obj.scroll.y;

  const angle = (scrollY % 360) * (Math.PI / 180);
  const radius = 6;

  const x = Math.cos(angle) * radius;
  const y = Math.sin(angle) * radius;

  addiv.style.boxShadow = `${x}px ${y}px var(--color-text-coloured)`;
});

/* PARALLAX2 LAYER ANIMATIONS */
// Function to update parallax layers based on scroll position
function updateParallaxLayers(scrollY) {
    const heroSection = document.getElementById('hero');
    const isMobile = window.innerWidth <= 860;

    if (heroSection) {
        const heroHeight = heroSection.offsetHeight;
        const heroRect = heroSection.getBoundingClientRect();
        const heroBottom = heroRect.bottom;

        // Background: Parallax effect at 1:0.5 speed throughout entire scroll
        // Blur: Start with blur, reduce to 0 at 35% scroll
        // Scale: 1.1 → 1.0 over 50% scroll
        if (heroSection) {
            // Move at 1:1 speed to fully compensate scroll (background appears fixed)
            // Desktop: 1.0x speed, Mobile: 0.5x speed
            const bgScrollSpeed = !isMobile ? 1.0 : 0.5;
            let backgroundPositionY = scrollY * bgScrollSpeed;

            // Blur: 5px → 0px over 35% scroll
            const blurScrollPercent = 0.35;
            const blurScrollProgress = Math.min(scrollY / (heroHeight * blurScrollPercent), 1);
            const blurStart = 5;
            const blurAmount = blurStart - (blurScrollProgress * blurStart);

            // Scale: 1.1 → 1.0 over 50% scroll
            const scaleScrollPercent = 0.5;
            const scaleScrollProgress = Math.min(scrollY / (heroHeight * scaleScrollPercent), 1);
            const scaleStart = 1.1;
            const scaleEnd = 1.0;
            const scaleAmount = scaleStart - (scaleScrollProgress * (scaleStart - scaleEnd));

            // Slight upward compensation as background scales down
            // Moves up ~20px as it scales from 1.1 to 1.0
            const scaleCompensation = (1 - scaleScrollProgress) * 20;
            const finalBackgroundY = backgroundPositionY - scaleCompensation;

            // Update CSS custom properties for ::before pseudo-element
            heroSection.style.setProperty('--bg-position-y', `${finalBackgroundY}px`);
            heroSection.style.setProperty('--bg-blur', `${blurAmount}px`);
            heroSection.style.setProperty('--bg-scale', scaleAmount);
        }

        // People: Animate from 75vh(mobile)/35vh(desktop)/scale/blur to 0/scale/0 blur over 60% scroll (30% for index3)
        // Mobile: 2.8125 → 2.0 (100% larger), Desktop: 1.875 → 1.0 (index3: 2.25 → 2.0, 1.5 → 1.0)
        if (peopleLayer) {
            // For screens > 860px height, animate over 100% of scroll instead of 60%
            const defaultScrollPercent = !isMobile && window.innerHeight > 860 ? 1.0 : 0.6;
            const peopleScrollPercent = window.INDEX3_PEOPLE_SCROLL_PERCENT || defaultScrollPercent;
            const peopleScrollProgress = Math.min(scrollY / (heroHeight * peopleScrollPercent), 1);

            // Separate blur animation duration (can be different from size/position)
            const peopleBlurPercent = window.INDEX3_PEOPLE_BLUR_PERCENT || peopleScrollPercent;
            const peopleBlurProgress = Math.min(scrollY / (heroHeight * peopleBlurPercent), 1);

            // Scale based on device (check for INDEX3 overrides)
            const defaultStartScaleMobile = 2.8125;
            const defaultStartScaleDesktop = 1.875;
            const peopleStartScale = isMobile
                ? (window.INDEX3_PEOPLE_START_SCALE_MOBILE || defaultStartScaleMobile)
                : (window.INDEX3_PEOPLE_START_SCALE_DESKTOP || defaultStartScaleDesktop);
            // For screens > 860px height, end scale is 10% larger (1.1 instead of 1.0)
            const defaultPeopleEndScale = !isMobile && window.innerHeight > 860 ? 1.1 : 1.0;
            const peopleEndScale = isMobile ? 2.0 : defaultPeopleEndScale;
            const peopleScale = peopleStartScale - (peopleScrollProgress * (peopleStartScale - peopleEndScale));

            // Position: 75vh(mobile)/35vh(desktop) → 0
            const defaultPeopleStartVh = isMobile ? 75 : 35;
            const peopleStartVh = isMobile
                ? (window.INDEX3_PEOPLE_START_VH_MOBILE || window.INDEX3_PEOPLE_START_VH || defaultPeopleStartVh)
                : (window.INDEX3_PEOPLE_START_VH_DESKTOP || defaultPeopleStartVh);
            const peopleBottom = peopleStartVh - (peopleScrollProgress * peopleStartVh);

            // Blur: 2px → 0px (5px → 0px for index3) - uses separate blur progress
            const peopleBlurStart = window.INDEX3_PEOPLE_BLUR_START || 2;
            const peopleBlur = peopleBlurStart - (peopleBlurProgress * peopleBlurStart);

            // Desktop: lower initial position by 50px
            // For screens > 1080px height: start 200px lower, end 150px lower
            if (isMobile) {
                peopleLayer.style.bottom = `${peopleBottom}vh`;
            } else if (window.innerHeight > 1080) {
                // Interpolate offset from -200px to -150px
                const pixelOffset = -200 + (peopleScrollProgress * 50);
                peopleLayer.style.bottom = `calc(${peopleBottom}vh + ${pixelOffset}px)`;
            } else {
                peopleLayer.style.bottom = `calc(${peopleBottom}vh - 50px)`;
            }
            peopleLayer.style.transform = `scale(${peopleScale})`;
            const peopleImg = peopleLayer.querySelector('img');
            if (peopleImg) {
                peopleImg.style.filter = `blur(${peopleBlur}px)`;
            }
        }

        // Jimmy: Animate from start position/scale/opacity to 0vh/100% scale/100% opacity over 20% scroll (mobile) or 30% scroll (desktop)
        // Support different starting positions and scales (index3.html uses -100vh and scale 2.66175)
        if (jimmyLayer) {
            const jimmyScrollPercent = isMobile ? 0.2 : 0.3;
            const jimmyScrollProgress = Math.min(scrollY / (heroHeight * jimmyScrollPercent), 1);

            // Apply ease-in easing (cubic) - slow start, fast end
            const easedProgress = jimmyScrollProgress * jimmyScrollProgress * jimmyScrollProgress;

            // Scale: startScale → endScale (desktop: 2.25→1.25, mobile: 1.59705→0.9)
            // For screens > 1080px height, 15% larger (2.5875→1.4375)
            let jimmyStartScale, jimmyEndScale;
            if (isMobile) {
                jimmyStartScale = window.INDEX3_JIMMY_START_SCALE || 1.365;
                jimmyEndScale = 0.9;
            } else if (window.innerHeight > 1080) {
                jimmyStartScale = 2.5875; // 2.25 × 1.15
                jimmyEndScale = 1.4375; // 1.25 × 1.15
            } else {
                jimmyStartScale = 2.25;
                jimmyEndScale = 1.25;
            }
            const jimmyScale = jimmyStartScale - (easedProgress * (jimmyStartScale - jimmyEndScale));

            // Debug logging (first call only)
            if (!window._jimmyDebugLogged) {
                window._jimmyDebugLogged = true;
            }

            // Position: jimmyStartVh → -5vh (desktop) / 0vh (mobile)
            const jimmyStartVh = window.INDEX3_JIMMY_START_VH || -20;
            const jimmyEndVh = isMobile ? 0 : -5;
            const jimmyBottom = jimmyStartVh + (jimmyScrollProgress * (jimmyEndVh - jimmyStartVh));

            // Blur: desktop 10px → 0px by 30%, mobile 8px → 0px by 20%
            const jimmyBlurPercent = isMobile ? 0.2 : 0.3;
            const jimmyBlurStart = isMobile ? 8 : 10;
            const jimmyBlurProgress = Math.min(scrollY / (heroHeight * jimmyBlurPercent), 1);
            const jimmyBlur = jimmyBlurStart - (jimmyBlurProgress * jimmyBlurStart);

            jimmyLayer.style.bottom = `${jimmyBottom}vh`;
            jimmyLayer.style.transform = `translateX(-50%) scale(${jimmyScale})`;

            const jimmyImg = jimmyLayer.querySelector('img');
            if (jimmyImg) {
                // Brightness: 0.2 (very dark) → 1.0 (normal) during scroll
                const jimmyBrightness = 0.2 + (jimmyScrollProgress * 0.8);
                jimmyImg.style.filter = `blur(${jimmyBlur}px) brightness(${jimmyBrightness})`;
            }
        }

        // Money: Moves at same speed as scroll, animates scale
        // Mobile: 2.25 → 2.0 (100% larger) from 75vh, Desktop: 1.5 → 1.0 from 50vh
        if (moneyLayer) {
            // Convert scrollY to vh
            const scrollYinVh = (scrollY / window.innerHeight) * 100;

            // Support different starting positions (index3.html uses 50vh on desktop, mobile always 75vh)
            const defaultMoneyStart = isMobile ? 75 : 50;
            const desktopMoneyStart = window.INDEX3_MONEY_START_VH || defaultMoneyStart;
            const moneyStartVh = isMobile ? 75 : desktopMoneyStart;

            // Move at 1:1 speed with scroll until reaching bottom
            let moneyBottom = Math.max(0, moneyStartVh - scrollYinVh);

            // Scale animation range (separate from position)
            const defaultScaleRange = isMobile ? 75 : 50;
            const desktopScaleRange = window.INDEX3_MONEY_SCALE_RANGE || defaultScaleRange;
            const moneyScaleRange = isMobile ? 75 : desktopScaleRange;

            // Scale based on device and scroll progress
            const scaleProgress = Math.min(scrollYinVh / moneyScaleRange, 1);
            // For screens > 1080px height, start scale is 15% larger (1.725 instead of 1.5)
            const defaultStartScale = !isMobile && window.innerHeight > 1080 ? 1.725 : 1.5;
            const moneyStartScale = isMobile ? 2.25 : defaultStartScale;
            // For screens > 1080px height, end scale is 10% larger than 1.15 (1.265 instead of 1.0)
            const defaultEndScale = !isMobile && window.innerHeight > 1080 ? 1.265 : 1.0;
            const moneyEndScale = isMobile ? 2.0 : defaultEndScale;
            const moneyScale = moneyStartScale - (scaleProgress * (moneyStartScale - moneyEndScale));

            // For screens > 1080px height: start 200px lower, end 100px higher
            let bottomStyle;
            if (!isMobile && window.innerHeight > 1080) {
                // Calculate scroll progress (0 at start, 1 at end)
                const scrollProgress = 1 - (moneyBottom / moneyStartVh);
                // Interpolate pixel offset from -200px to +100px
                const pixelOffset = -200 + (scrollProgress * 300);
                bottomStyle = `calc(${moneyBottom}vh + ${pixelOffset}px)`;
            } else {
                bottomStyle = `${moneyBottom}vh`;
            }

            moneyLayer.style.bottom = bottomStyle;
            moneyLayer.style.transform = `scale(${moneyScale})`;
        }

        // Bill8: Move downwards and to the left as user scrolls
        const bill8 = document.getElementById('bill8');
        if (bill8) {
            // Move down (increase top) and left (decrease left) as scroll increases
            const scrollProgress = Math.min(scrollY / heroHeight, 1);

            // Starting positions
            const startTop = 10; // vh
            const startLeft = 70; // percentage

            // End positions after full scroll
            const endTop = 60; // vh (moves down 50vh)
            const endLeft = 20; // percentage (moves left to 20%)

            const currentTop = startTop + (scrollProgress * (endTop - startTop));
            const currentLeft = startLeft - (scrollProgress * (startLeft - endLeft));

            bill8.style.top = `${currentTop}vh`;
            bill8.style.left = `${currentLeft}%`;
        }
    }
}

if (backgroundLayer || peopleLayer || jimmyLayer || moneyLayer) {
    // Update layers on scroll
    scroller.on('scroll', (obj) => {
        updateParallaxLayers(obj.scroll.y);
    });

    // Note: Initial call to updateParallaxLayers(0) is made inside imagesLoaded callback above
}

/* ANIM CREW */
var tlt = gsap.timeline({
    scrollTrigger: {
      trigger: '.crewInfo',
      scroller: '.scroll-container',
      scrub: true
    }
  });

tlt.from('.crewInfo', { opacity: 0, ease: 'power2' }, 0).to('.crewInfo', { opacity: 1, ease: 'power2' }, 0);

/* MAIN */      
$(function(){

    /* GO TO THE TOP */
    $('html, body').animate({scrollTop: 2}).animate({scrollTop: 0});

    /* COOKIES - GDPR/CPRA/GPC compliant consent flow.
       Banner shows only when no prior decision (Accept or Reject) and GPC is not signaling.
       Accept → window.bgConsent.grant() loads gtag + youtube-nocookie iframe.
       Reject → window.bgConsent.deny() suppresses both. */
    setTimeout(function() {
        var hasDecided = false;

        // Prior decision in localStorage (Accept OR Reject both count)
        if (typeof(Storage) !== 'undefined') {
            var storageValue = localStorage.getItem('BeastGamesCookies');
            hasDecided = (storageValue === 'Accept' || storageValue === 'Reject');
        }
        // Or in cookie
        if (!hasDecided && typeof Cookies !== 'undefined') {
            var cookieValue = Cookies.get('BeastGamesCookies');
            hasDecided = (cookieValue === 'Accept' || cookieValue === 'Reject');
        }
        // GPC signal from browser = treat as decided (denied) — no banner nagging
        if (!hasDecided && navigator.globalPrivacyControl === true) {
            hasDecided = true;
        }

        if (!hasDecided) {
            $('.cookies_alert').addClass('showCookies');
        } else {
            $('.cookies_alert').removeClass('showCookies').addClass('hideCookies');
        }
    }, 500);

    // Handle accept button click — explicit opt-in.
    // Loads analytics (gtag) and the YouTube (nocookie) trailer iframe via window.bgConsent.grant().
    $('.accept').click(function(e) {
        e.preventDefault();

        $('.cookies_alert').removeClass('showCookies').addClass('hideCookies');

        if (typeof(Storage) !== 'undefined') {
            localStorage.setItem('BeastGamesCookies', 'Accept');
        }
        if (typeof Cookies !== 'undefined') {
            Cookies.set('BeastGamesCookies', 'Accept', { expires: 365, path: '/', sameSite: 'Lax' });
        }
        if (window.bgConsent) window.bgConsent.grant();
    });

    // Handle reject button click — explicit opt-out.
    // Suppresses analytics + trailer iframe via window.bgConsent.deny().
    $('.reject').click(function(e) {
        e.preventDefault();

        $('.cookies_alert').removeClass('showCookies').addClass('hideCookies');

        if (typeof(Storage) !== 'undefined') {
            localStorage.setItem('BeastGamesCookies', 'Reject');
        }
        if (typeof Cookies !== 'undefined') {
            Cookies.set('BeastGamesCookies', 'Reject', { expires: 365, path: '/', sameSite: 'Lax' });
        }
        if (window.bgConsent) window.bgConsent.deny();
    });

    $('.readmore').click(function() {
        window.open('cookie-policy.html', '_blank');
    });
    
	/* NAV TOGGLE */
	var overlay = $('.overlay-menu');
	var showNav;
	var hideNav;
	
	$('.hamburger').on('click', function() {
        
		$('.hamburger #nav-toggle').addClass('active');
		
		overlay.css('display', 'block');
		
		setTimeout(function() {
			overlay.addClass('overlay-open');
		}, 20);
        
	});
	
	$('.overlay-menu, .navigationMobile a').on('click', function() {

        overlay.removeClass('overlay-open');

		setTimeout(function() {
			overlay.css('display', 'none');
		}, 800);
		
		$('.hamburger #nav-toggle').removeClass('active');
        
	});
    
    /* NAVIGATION MENU */
    const navButtons = {
        '1st': document.getElementById('nav-btn-1'),  // HOME
        '2nd': document.getElementById('nav-btn-2'),  // TRAILER
        '3rd': document.getElementById('nav-btn-3'),  // SEASON 1
        '4th': document.getElementById('nav-btn-4'),  // The Crew
        '5th': document.getElementById('nav-btn-5'),  // in the news
        '6th': document.getElementById('nav-btn-6'),  // our partners
        '7th': document.getElementById('nav-btn-7'),  // what they are saying
        '8th': document.getElementById('nav-btn-8')   // (reserved for future use)
    };

    let currentSection = '1st';
    const sectionOrder = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th', '9th', '10th'];

    scroller.on('call', (callValue, way) => {
        // When section enters from bottom, we're still viewing the previous section
        // So highlight the section two positions back (accounting for scroll position)
        if (way === 'enter') {
            const currentIndex = sectionOrder.indexOf(callValue);
            // Highlight two positions back to show the section currently being viewed
            let highlightIndex = currentIndex - 2;
            if (highlightIndex < 0) {
                highlightIndex = 0; // Default to first menu item
            }
            const sectionToHighlight = sectionOrder[highlightIndex];
            currentSection = sectionToHighlight;

            // Clear all current states
            Object.values(navButtons).forEach(btn => {
                if (btn) btn.classList.remove('current');
            });

            // Set current state for active button
            const activeBtn = navButtons[currentSection];
            if (activeBtn) activeBtn.classList.add('current');
        }
    });
    
    var mmnav = document.getElementById('navigationMobile');
    var btns = mmnav.getElementsByClassName('li.navigationMobileBtn > a');
    
    for (var i = 0; i < btns.length; i++) {

        btns[i].addEventListener('click', function() {
            var current = document.getElementsByClassName('current');
            current[0].className = current[0].className.replace(' current', '');
            this.className += ' current';
        });
        
    };
    
	/* BACK TO HP */
	function TopPage() {
        scroller.scrollTo(0, 0);
	}
	
	$('.headerlogo, a#back-to-top').on('click', function() {
		TopPage();
	});
    
    scroller.on('scroll', (position) => {
        
        var x = position.scroll.y;
        
        if ((position.scroll.y) > 150) {

            $('a#back-to-top').addClass('show');

        } else {

            $('a#back-to-top').removeClass('show');
        }

    });
  
    /* START VIDEO BG */
    // Note: #bgVideo is an iframe, not a video element, so no play() method needed
    // The YouTube iframe autoplays via URL parameters

    /* HP ROTATION */
    var $els = $('div[id^=line]'),
    i = 0,
    len = $els.length;

    $els.slice(1).hide();
    $els.eq(0).hide().delay(200).fadeIn(1200, 'easeInOutQuint');
    $('#countdown').delay(200).fadeIn(1200, 'easeInOutQuint');

    setInterval(function() {
        $els.eq(i).fadeOut(400, 'easeInOutExpo', function() {
            i = (i + 1) % len
            $els.eq(i).fadeIn(1200, 'easeInOutQuint');
        })
    }, 2147483647)

    /* VIDEO */
    new VenoBox({
        selector: '.videoWork',
        maxWidth: '100%',
        spinner: 'wave',
        spinColor: '#e62875'
    });
    
    /* NEWS SLIDER */
    const newsSwiper = new Swiper ('.news-slider', {
        direction: 'horizontal',
        simulateTouch: true,
        centeredSlides: false,
        speed: 800,
        spaceBetween: 80,
        freeMode: true,
        grabCursor: true,
        mousewheel: {
            forceToAxis: true,
            sensitivity: 1
        },
        breakpoints: {
            550: {
                slidesPerView: 1.2
            },
            768: {
                slidesPerView: 2,
                spaceBetween: 40
            },
            1024: {
                slidesPerView: 3,
                spaceBetween: 60
            }
        },
        navigation: false,
        pagination: false,
        loop: true
    });

    /* SCROLL-BASED HORIZONTAL MOVEMENT FOR NEWS SECTIONS */
    let lastScrollY = 0;
    const scrollSensitivity = 0.2; // Pixels to scroll horizontally per pixel of vertical scroll (90% slower)

    // Track scroll positions for each section independently
    const sectionScrollPositions = new Map();

    // Use Locomotive Scroll's scroll event with throttling for performance
    let ticking = false;

    scroller.on('scroll', (args) => {
        if (!ticking) {
            window.requestAnimationFrame(() => {
                const currentScrollY = args.scroll.y;
                const scrollDelta = currentScrollY - lastScrollY;
                lastScrollY = currentScrollY;

                // Check if BTS or News sections are in viewport
                const btsSection = document.getElementById('BTS');
                const newsSection = document.getElementById('news');

                [btsSection, newsSection].forEach(section => {
                    if (section && scrollDelta !== 0) {
                        const rect = section.getBoundingClientRect();
                        const inViewport = rect.top < window.innerHeight && rect.bottom > 0;

                        if (inViewport) {
                            const newsContainer = section.querySelector('.newsContainer');
                            if (newsContainer) {
                                // Initialize position if not exists
                                if (!sectionScrollPositions.has(section.id)) {
                                    sectionScrollPositions.set(section.id, 0);
                                }

                                // Get current scroll position
                                let currentScrollLeft = sectionScrollPositions.get(section.id);

                                // Calculate new position
                                const newScrollLeft = currentScrollLeft + (scrollDelta * scrollSensitivity);

                                // Get max scroll (total width - visible width)
                                const maxScroll = newsContainer.scrollWidth - newsContainer.clientWidth;

                                // Clamp between 0 and max
                                const clampedScroll = Math.max(0, Math.min(newScrollLeft, maxScroll));

                                // Apply scroll
                                newsContainer.scrollLeft = clampedScroll;

                                // Update tracked position
                                sectionScrollPositions.set(section.id, clampedScroll);
                            }
                        }
                    }
                });

                ticking = false;
            });
            ticking = true;
        }
    });

    /* DISABLE SWIPER FOR REVIEWS SLIDER - Use CSS animation instead */
    // No Swiper initialization for .reviews-slider
    
    /* QUOTES ROTATION - Seamless infinite scroll */
    // Clone review items immediately for seamless loop
    const reviewWrapper = $('.reviews-slider .swiper-wrapper');
    if (reviewWrapper.length) {
        // First, clone all review items
        const reviewItems = reviewWrapper.html();
        reviewWrapper.append(reviewItems); // Duplicate for seamless loop

        // On mobile, add one more duplicate to prevent gaps with wider cards
        if (window.innerWidth <= 860) {
            reviewWrapper.append(reviewItems); // Triple content on mobile
        }

        // Apply animation immediately
        const duration = window.innerWidth <= 860 ? '50s' : '40s'; // Faster scroll for desktop
        reviewWrapper.css({
            'animation': `scrollReviews ${duration} linear infinite`,
            '-webkit-animation': `scrollReviews ${duration} linear infinite`,
            'animation-delay': '0s',
            '-webkit-animation-delay': '0s'
        });

        // Also add class for CSS targeting
        reviewWrapper.addClass('continuous-scroll');

        // Force animation start
        reviewWrapper[0].style.animationPlayState = 'running';
        reviewWrapper[0].style.webkitAnimationPlayState = 'running';
    }
    
    var animationDuration = 100; // 2000 millieseconds

    function animateItems(){
       $('.claimTxt span').each(function(i, item) {
          setTimeout(function(){
            $(item).addClass('showItemTop');
          }, i * animationDuration);
       });
    }
    
    /* ANIMATION */
    $('.partnersContainer_01, .partnersContainer_02, .partnersContainer_03, .partnersContainer_04, .claimTxt, .goalsContainer').bind('inview', function(event, visible) {

        if (visible) {
            $('.partnerItem', this).addClass('showItem');
            $('.itemGoal', this).each(function(i) {
                var item = $(this);
                setTimeout(function() {
                    item.addClass('showItem');
                }, i * 200);
            });
            animateItems();

		}

	});
    
});