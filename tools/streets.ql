[out:json][bbox:-6.2722,106.9428,-6.2285,107.0054][timeout:55];
(way[highway~"^(primary|secondary|tertiary|motorway|trunk|primary_link|secondary_link|motorway_link|trunk_link)$"];way[waterway~"canal|river"];way[natural=water];way[water];way[barrier~"wall|fence|retaining_wall"];
node[highway~"crossing|bus_stop|traffic_signals|street_lamp"];node[amenity~"fuel|place_of_worship|pharmacy|hospital|bank|school|clinic|fast_food|atm|police|parking|restaurant"];node[shop~"convenience|supermarket|mall|motorcycle|car_repair"];node[power~"pole|tower"];node[railway=station];way[power~"line|minor_line"];);
out geom;
