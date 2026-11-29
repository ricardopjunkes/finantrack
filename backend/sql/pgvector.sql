-- Execute manualmente somente em ambiente autorizado, após instalar a extensão.
-- Não faz parte das migrations automáticas da aplicação.
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA public;
SELECT extname, extversion FROM pg_extension WHERE extname = 'vector';
