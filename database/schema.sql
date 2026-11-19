-- =====================================================================
-- MEDTECH PORTAL — MySQL Schema
-- Compatible with MySQL 8.x / MariaDB 10.5+
-- =====================================================================

USE medtech_db;

-- ---------------------------------------------------------------------
-- USERS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(120) NOT NULL,
    email         VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'sales',
    is_active     TINYINT(1)   NOT NULL DEFAULT 1,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_users_email (email),
    INDEX idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- MANUFACTURERS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS manufacturers (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_name    VARCHAR(200) NOT NULL,
    contact_person  VARCHAR(120),
    mobile          VARCHAR(30),
    email           VARCHAR(120),
    address         TEXT,
    gstin           VARCHAR(30),
    opening_balance DECIMAL(12,2) NOT NULL DEFAULT 0,
    is_active       TINYINT(1)    NOT NULL DEFAULT 1,
    created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- DISTRIBUTORS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS distributors (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    company_name    VARCHAR(200) NOT NULL,
    contact_person  VARCHAR(120),
    mobile          VARCHAR(30),
    email           VARCHAR(120),
    address         TEXT,
    gstin           VARCHAR(30),
    opening_balance DECIMAL(12,2) NOT NULL DEFAULT 0,
    is_active       TINYINT(1)    NOT NULL DEFAULT 1,
    created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- CUSTOMERS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS customers (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    name            VARCHAR(200) NOT NULL,
    organization    VARCHAR(200),
    contact_person  VARCHAR(120),
    mobile          VARCHAR(30),
    email           VARCHAR(120),
    gstin           VARCHAR(30),
    billing_address TEXT,
    opening_balance DECIMAL(12,2) NOT NULL DEFAULT 0,
    is_active       TINYINT(1)    NOT NULL DEFAULT 1,
    created_at      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_customers_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- PRODUCTS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    name                VARCHAR(200) NOT NULL,
    code                VARCHAR(80)  NOT NULL UNIQUE,
    category            VARCHAR(120),
    brand               VARCHAR(120),
    description         TEXT,
    specifications      TEXT,
    purchase_price      DECIMAL(12,2) NOT NULL DEFAULT 0,
    selling_price       DECIMAL(12,2) NOT NULL DEFAULT 0,
    gst_rate            DECIMAL(5,2)  NOT NULL DEFAULT 0,
    opening_stock       INT           NOT NULL DEFAULT 0,
    current_stock       INT           NOT NULL DEFAULT 0,
    low_stock_threshold INT           NOT NULL DEFAULT 10,
    image_path          VARCHAR(255),
    manufacturer_id     INT,
    distributor_id      INT,
    is_active           TINYINT(1)    NOT NULL DEFAULT 1,
    created_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_products_code (code),
    INDEX idx_products_category (category),
    INDEX idx_products_manufacturer (manufacturer_id),
    INDEX idx_products_distributor (distributor_id),
    CONSTRAINT fk_products_manufacturer
        FOREIGN KEY (manufacturer_id) REFERENCES manufacturers(id) ON DELETE SET NULL,
    CONSTRAINT fk_products_distributor
        FOREIGN KEY (distributor_id) REFERENCES distributors(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- PURCHASES
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS purchases (
    id                  INT AUTO_INCREMENT PRIMARY KEY,
    purchase_number     VARCHAR(50) NOT NULL UNIQUE,
    supplier_type       VARCHAR(20) NOT NULL DEFAULT 'manufacturer',
    manufacturer_id     INT,
    distributor_id      INT,
    supplier_invoice_no VARCHAR(80),
    purchase_date       DATE NOT NULL,
    subtotal            DECIMAL(12,2) NOT NULL DEFAULT 0,
    gst_amount          DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount            DECIMAL(12,2) NOT NULL DEFAULT 0,
    total_amount        DECIMAL(12,2) NOT NULL DEFAULT 0,
    paid_amount         DECIMAL(12,2) NOT NULL DEFAULT 0,
    payment_status      VARCHAR(20) NOT NULL DEFAULT 'pending',
    notes               TEXT,
    created_by          INT,
    created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_purchases_number (purchase_number),
    INDEX idx_purchases_date (purchase_date),
    CONSTRAINT fk_purchases_manufacturer
        FOREIGN KEY (manufacturer_id) REFERENCES manufacturers(id) ON DELETE SET NULL,
    CONSTRAINT fk_purchases_distributor
        FOREIGN KEY (distributor_id) REFERENCES distributors(id) ON DELETE SET NULL,
    CONSTRAINT fk_purchases_user
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- PURCHASE ITEMS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS purchase_items (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    purchase_id INT NOT NULL,
    product_id  INT NOT NULL,
    batch_no    VARCHAR(80),
    expiry_date DATE,
    quantity    INT NOT NULL DEFAULT 0,
    unit_price  DECIMAL(12,2) NOT NULL DEFAULT 0,
    gst_rate    DECIMAL(5,2)  NOT NULL DEFAULT 0,
    gst_amount  DECIMAL(12,2) NOT NULL DEFAULT 0,
    line_total  DECIMAL(12,2) NOT NULL DEFAULT 0,
    INDEX idx_pi_purchase (purchase_id),
    INDEX idx_pi_product (product_id),
    CONSTRAINT fk_pi_purchase
        FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
    CONSTRAINT fk_pi_product
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- SALES
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sales (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    sale_number    VARCHAR(50) NOT NULL UNIQUE,
    customer_id    INT NOT NULL,
    sale_date      DATE NOT NULL,
    status         VARCHAR(20) NOT NULL DEFAULT 'pending',
    subtotal       DECIMAL(12,2) NOT NULL DEFAULT 0,
    gst_amount     DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount       DECIMAL(12,2) NOT NULL DEFAULT 0,
    total_amount   DECIMAL(12,2) NOT NULL DEFAULT 0,
    paid_amount    DECIMAL(12,2) NOT NULL DEFAULT 0,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    notes          TEXT,
    created_by     INT,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sales_number (sale_number),
    INDEX idx_sales_customer (customer_id),
    INDEX idx_sales_date (sale_date),
    CONSTRAINT fk_sales_customer
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
    CONSTRAINT fk_sales_user
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- SALE ITEMS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sale_items (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    sale_id    INT NOT NULL,
    product_id INT NOT NULL,
    quantity   INT NOT NULL DEFAULT 0,
    unit_price DECIMAL(12,2) NOT NULL DEFAULT 0,
    gst_rate   DECIMAL(5,2)  NOT NULL DEFAULT 0,
    gst_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    line_total DECIMAL(12,2) NOT NULL DEFAULT 0,
    INDEX idx_si_sale (sale_id),
    INDEX idx_si_product (product_id),
    CONSTRAINT fk_si_sale
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
    CONSTRAINT fk_si_product
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- INVOICES
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoices (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    invoice_number VARCHAR(50) NOT NULL UNIQUE,
    invoice_type   VARCHAR(20) NOT NULL DEFAULT 'sale',
    sale_id        INT,
    purchase_id    INT,
    customer_id    INT,
    invoice_date   DATE NOT NULL,
    due_date       DATE,
    subtotal       DECIMAL(12,2) NOT NULL DEFAULT 0,
    gst_amount     DECIMAL(12,2) NOT NULL DEFAULT 0,
    discount       DECIMAL(12,2) NOT NULL DEFAULT 0,
    total_amount   DECIMAL(12,2) NOT NULL DEFAULT 0,
    paid_amount    DECIMAL(12,2) NOT NULL DEFAULT 0,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    payment_mode   VARCHAR(30),
    notes          TEXT,
    created_by     INT,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_inv_number (invoice_number),
    INDEX idx_inv_customer (customer_id),
    INDEX idx_inv_status (payment_status),
    CONSTRAINT fk_inv_sale
        FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE SET NULL,
    CONSTRAINT fk_inv_purchase
        FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE SET NULL,
    CONSTRAINT fk_inv_customer
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL,
    CONSTRAINT fk_inv_user
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- STOCK MOVEMENTS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS stock_movements (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    product_id     INT NOT NULL,
    movement_type  VARCHAR(30) NOT NULL,
    quantity       INT NOT NULL,
    reference_type VARCHAR(30),
    reference_id   INT,
    batch_no       VARCHAR(80),
    expiry_date    DATE,
    notes          TEXT,
    created_by     INT,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_sm_product (product_id),
    INDEX idx_sm_type (movement_type),
    CONSTRAINT fk_sm_product
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT fk_sm_user
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- LEDGER ENTRIES
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ledger_entries (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    ledger_type    VARCHAR(20) NOT NULL,
    party_id       INT,
    entry_date     DATE NOT NULL,
    description    VARCHAR(255),
    debit          DECIMAL(12,2) NOT NULL DEFAULT 0,
    credit         DECIMAL(12,2) NOT NULL DEFAULT 0,
    balance        DECIMAL(12,2) NOT NULL DEFAULT 0,
    reference_type VARCHAR(30),
    reference_id   INT,
    created_by     INT,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_le_type_party (ledger_type, party_id),
    INDEX idx_le_date (entry_date),
    CONSTRAINT fk_le_user
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- PAYMENTS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    payment_type VARCHAR(20) NOT NULL,
    party_id     INT NOT NULL,
    invoice_id   INT,
    amount       DECIMAL(12,2) NOT NULL,
    payment_mode VARCHAR(30),
    payment_date DATE NOT NULL,
    reference_no VARCHAR(80),
    notes        TEXT,
    created_by   INT,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_pay_party (payment_type, party_id),
    INDEX idx_pay_invoice (invoice_id),
    CONSTRAINT fk_pay_invoice
        FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE SET NULL,
    CONSTRAINT fk_pay_user
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- AUDIT LOGS
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT,
    action     VARCHAR(20) NOT NULL,
    entity     VARCHAR(50) NOT NULL,
    entity_id  INT,
    details    TEXT,
    ip_address VARCHAR(50),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_audit_user (user_id),
    INDEX idx_audit_entity (entity, entity_id),
    CONSTRAINT fk_audit_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;