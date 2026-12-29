const theme = {
            theme: {
                extend: {
                    fontFamily: {
                        sans: ['Inter', 'sans-serif'],
                    },
                    colors: {
                        'primary-blue': '#104974',
                        'secondary-yellow': '#FDBA74',
                        'success-green': '#10B981',
                        'warning-red': '#EF4444',
                        'meter-color': '#1E40AF',
                        'mosfet-color': '#1D4ED8',
                        'ic-color': '#7C3AED',
                        'low-signal': '#FCA5A5', // Light Red/Low
                        'high-signal': '#10B981', // Green/High
                        'teacher-bg': '#F0F9FF', // Light Blue for Teacher
                        'friend-bg': '#ECFDF5',   // Light Mint for Friend
                        'slate-dark': '#1E293B'
                    }
                }
            }
        };

module.exports = { ...theme, content: ["./index.html", "./public/experiments.html", "./public/*.js"] };
