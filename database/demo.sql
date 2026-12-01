-- OPTIONAL demo data for local development and screenshots (npm run db:demo).
-- These are made-up SAMPLE listings. Do NOT load them into the client's live database.
-- Safe to re-run: nothing is inserted if sample rows already exist.
INSERT INTO properties (title, location, city, price_inr, area_sqft, facing, status, description, image_url)
SELECT * FROM (
  SELECT 'Sample Plot – Kanke Road' AS title, 'Kanke Road, Ranchi' AS location, 'Ranchi' AS city, 4500000 AS price_inr, 1800 AS area_sqft, 'East' AS facing, 'new' AS status, 'SAMPLE LISTING for demonstration only. Corner plot close to the main road.' AS description, 'images/ginjo-thakurgaon.jpg' AS image_url
  UNION ALL
  SELECT 'Sample Plot – Namkum', 'Namkum, Ranchi', 'Ranchi', 3200000, 1500, 'North', 'standard', 'SAMPLE LISTING for demonstration only. Residential plot in a developing area.', 'images/budmu.jpg'
  UNION ALL
  SELECT 'Sample Layout – Ormanjhi', 'Ormanjhi, Ranchi', 'Ranchi', 2800000, 1350, NULL, 'standard', 'SAMPLE LISTING for demonstration only. Plotted layout with internal roads.', 'images/budmu.jpg'
  UNION ALL
  SELECT 'Sample Plot – Hazaribagh Road', 'Hazaribagh Road, Ranchi', 'Ranchi', 9800000, 3600, 'Road', 'premium', 'SAMPLE LISTING for demonstration only. Road-facing plot suited to commercial use.', 'images/ginjo-thakurgaon.jpg'
  UNION ALL
  SELECT 'Sample Plot – Jamshedpur', 'Adityapur, Jamshedpur', 'Jamshedpur', 5200000, 2000, 'West', 'new', 'SAMPLE LISTING for demonstration only. Plot near the industrial area.', 'images/budmu.jpg'
  UNION ALL
  SELECT 'Sample Farm Land – Hazaribagh', 'Barkagaon, Hazaribagh', 'Hazaribagh', 12500000, 43560, NULL, 'standard', 'SAMPLE LISTING for demonstration only. One-acre land parcel for long-term investment.', 'images/budmu.jpg'
  UNION ALL
  SELECT 'Sample Plot – Dhanbad', 'Bank More, Dhanbad', 'Dhanbad', 6700000, 2400, 'South', 'premium', 'SAMPLE LISTING for demonstration only. Well-connected plot in a prime locality.', 'images/ginjo-thakurgaon.jpg'
  UNION ALL
  SELECT 'Sample Plot – Bokaro', 'Sector 4, Bokaro', 'Bokaro', 3900000, 1600, 'East', 'standard', 'SAMPLE LISTING for demonstration only. Compact residential plot.', 'images/ginjo-thakurgaon.jpg'
) AS demo
WHERE NOT EXISTS (SELECT 1 FROM properties WHERE title LIKE 'Sample %');
