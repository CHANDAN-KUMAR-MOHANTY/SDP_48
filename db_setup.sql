-- =====================================================================
-- BuildAsset Logistics (SDP_48) - PostgreSQL Database Setup Script
-- =====================================================================
-- Run this script in pgAdmin, psql, or your preferred PostgreSQL client.

-- 1. Create database (if it doesn't already exist)
CREATE DATABASE "SDP_48";

-- Connect to SDP_48 database:
-- \c SDP_48

-- 2. Schema Table Previews & Manual Creation (Optional)
-- Note: spring.jpa.hibernate.ddl-auto=update is enabled across all microservices,
-- so Hibernate will automatically create/update these tables on service startup.
-- However, if you want to create or verify them manually in pgAdmin, use these DDL statements:

-- Table: notifications (managed by notificationservice on port 8085)
CREATE TABLE IF NOT EXISTS notifications (
    id BIGSERIAL PRIMARY KEY,
    recipient_username VARCHAR(255) NOT NULL,
    booking_reference VARCHAR(255),
    equipment_id BIGINT,
    equipment_name VARCHAR(255),
    notification_type VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'UNREAD',
    created_at VARCHAR(100) NOT NULL
);

-- Table: payments (managed by paymentservice on port 8086)
CREATE TABLE IF NOT EXISTS payments (
    id BIGSERIAL PRIMARY KEY,
    transaction_id VARCHAR(255) UNIQUE NOT NULL,
    booking_reference VARCHAR(255) NOT NULL,
    contractor_username VARCHAR(255) NOT NULL,
    equipment_id BIGINT NOT NULL,
    equipment_name VARCHAR(255),
    start_date VARCHAR(50),
    end_date VARCHAR(50),
    total_days BIGINT,
    daily_rate DOUBLE PRECISION,
    subtotal DOUBLE PRECISION NOT NULL,
    tax_rate DOUBLE PRECISION DEFAULT 18.0,
    tax_amount DOUBLE PRECISION NOT NULL,
    total_amount DOUBLE PRECISION NOT NULL,
    delivery_site_address VARCHAR(255),
    payment_method VARCHAR(100) NOT NULL,
    payment_status VARCHAR(50) NOT NULL DEFAULT 'SUCCESS',
    payment_date VARCHAR(100) NOT NULL
);

-- 3. Verification Queries for pgAdmin
-- Run these in pgAdmin Query Tool to view live data as services run:
-- SELECT * FROM notifications ORDER BY id DESC;
-- SELECT * FROM payments ORDER BY id DESC;

-- 3. Initial Sample Data Seed (Optional: You can insert this after tables are created)

INSERT INTO equipment (equipment_name, category, model_number, hourly_rate, daily_rate, status, current_location)
VALUES 
('Caterpillar 320 Hydraulic Excavator', 'EXCAVATOR', 'CAT-320-GC', 85.0, 550.0, 'AVAILABLE', 'Central Depot Yard'),
('Komatsu PC210LC Crawler Excavator', 'EXCAVATOR', 'PC210LC-11', 75.0, 480.0, 'AVAILABLE', 'Central Depot Yard'),
('Liebherr LTM 11200 Mobile Crane', 'CRANE', 'LTM-11200-9.1', 250.0, 1800.0, 'AVAILABLE', 'Heavy Crane Yard North'),
('CAT D8T Heavy Track Bulldozer', 'BULLDOZER', 'CAT-D8T-WH', 110.0, 750.0, 'AVAILABLE', 'Central Depot Yard'),
('Volvo L250H Wheel Loader', 'LOADER', 'L250H-STAGE-V', 90.0, 600.0, 'AVAILABLE', 'South Depot Yard'),
('Schwing Stetter Concrete Mixer Truck', 'CONCRETE_MIXER', 'AM-6-FHC', 60.0, 390.0, 'AVAILABLE', 'East Fleet Station');
