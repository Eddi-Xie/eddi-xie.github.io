// Clips and photos for the Creative, Cooking and Sport walls.
// Add one line per clip: { src, poster, tag, caption }. src is a short muted loop (MP4, H.264,
// about 720 px tall, a few seconds) or a photo (JPG). tag must match one of the page's filters.
// Leave a list empty and the page shows placeholders.
window.MEDIA = {
  creative: [],
  cooking: [],
  sport: [],
};

// What each page is waiting for, shown as placeholders until the real files arrive.
window.MEDIA_PLACEHOLDERS = {
  creative: [['Film', 'Muay Thai club edit'], ['Music', 'Guitar'], ['Film', 'Club edit'], ['Film', 'Fight-night cut']],
  cooking: [['Timelapses', 'Cooking timelapse'], ['Plates', 'Plate'], ['Plates', 'Plate'], ['Timelapses', 'Meal prep'], ['Plates', 'Plate'], ['Plates', 'Plate']],
  sport: [['Muay Thai', 'Muay Thai'], ['Snowboarding', 'Snowboarding'], ['Volleyball', 'Volleyball'], ['Tennis', 'Tennis'], ['Muay Thai', 'Pads'], ['Snowboarding', 'Snowboarding']],
};
