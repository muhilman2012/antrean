<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="description" content="{{ $appDescription ?? 'Sistem Pemanggilan Antrian Bergilir Multi-Konter, Display TV, dan Kios Ambil Nomor Mandiri.' }}">
    <meta name="theme-color" content="#141413">
    <meta name="mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
    <meta id="app-apple-title" name="apple-mobile-web-app-title" content="{{ $appTitle ?? 'Sistem Antrian' }}">
    <title>{{ $appTitle ?? 'Sistem Antrian' }} — Pemanggilan Bergilir</title>

    <link id="app-favicon" rel="icon" type="{{ $iconType ?? 'image/svg+xml' }}" href="{{ $iconUrl ?? '/default-icon.svg' }}">
    <link id="app-shortcut-icon" rel="shortcut icon" href="{{ $shortcutIconUrl ?? '/favicon-32x32.png' }}">
    <link id="app-apple-icon" rel="apple-touch-icon" sizes="180x180" href="{{ $appleTouchIconUrl ?? '/apple-touch-icon.png' }}">

    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/main.jsx'])
</head>
<body class="bg-[#F5F4F0] text-[#141413] antialiased selection:bg-[#B83808] selection:text-white">
    <div id="app"></div>
    <script id="app-bootstrap" type="application/json">@json($bootstrap ?? null)</script>
</body>
</html>
