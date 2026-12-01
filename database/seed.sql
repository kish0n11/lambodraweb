-- The two original Lambodra listings. Add latitude/longitude from the admin panel
-- once you have the exact pin (left empty on purpose rather than guessing).
INSERT INTO properties
  (title, location, city, price_inr, area_sqft, facing, status, description, image_url, is_featured)
SELECT * FROM (
  SELECT 'Ginjo Thakurgaon' AS title, 'Ginjo Thakurgaon, Ranchi' AS location, 'Ranchi' AS city,
         22000000 AS price_inr, 7241 AS area_sqft, 'Road' AS facing, 'premium' AS status,
         'Premium road-facing property offering excellent accessibility and long-term investment potential.' AS description,
         'images/ginjo-thakurgaon.jpg' AS image_url, 1 AS is_featured
  UNION ALL
  SELECT 'Budmu', 'Budmu, Jharkhand', 'Budmu', 75000000, 17422, NULL, 'new',
         'Strategically positioned property suitable for residential development and long-term investment.',
         'images/budmu.jpg', 1
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM properties);
