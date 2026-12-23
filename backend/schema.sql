--
-- PostgreSQL database dump
--

\restrict 7G2jMpil9clHXc0oxSUqBQmlrlf3kxaBclSMwnBOcVVIqERjJcJr9ZvHbCb1wuE

-- Dumped from database version 18.3
-- Dumped by pg_dump version 18.3

-- Started on 2026-12-21 19:52:08

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 227 (class 1259 OID 32984)
-- Name: activity_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.activity_logs (
    id uuid NOT NULL,
    user_id uuid,
    action character varying(100) NOT NULL,
    description character varying(500) NOT NULL,
    ip_address character varying(64) NOT NULL,
    metadata_json jsonb NOT NULL,
    created_at timestamp with time zone NOT NULL
);


ALTER TABLE public.activity_logs OWNER TO postgres;

--
-- TOC entry 228 (class 1259 OID 33005)
-- Name: billing_profiles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.billing_profiles (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    company_name character varying(200),
    tax_id character varying(100),
    address character varying(500),
    billing_email character varying(255),
    updated_at timestamp with time zone NOT NULL
);


ALTER TABLE public.billing_profiles OWNER TO postgres;

--
-- TOC entry 223 (class 1259 OID 24712)
-- Name: document_chunks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.document_chunks (
    id uuid NOT NULL,
    task_id uuid NOT NULL,
    content text NOT NULL,
    created_at timestamp with time zone NOT NULL
);


ALTER TABLE public.document_chunks OWNER TO postgres;

--
-- TOC entry 229 (class 1259 OID 33022)
-- Name: invoices; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.invoices (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    invoice_number character varying(50) NOT NULL,
    amount double precision NOT NULL,
    currency character varying(10) NOT NULL,
    status character varying(20) NOT NULL,
    description character varying(300) NOT NULL,
    paid_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL
);


ALTER TABLE public.invoices OWNER TO postgres;

--
-- TOC entry 233 (class 1259 OID 33104)
-- Name: signature_contacts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.signature_contacts (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    email character varying(255) NOT NULL,
    name character varying(150) NOT NULL,
    company character varying(200),
    phone character varying(30),
    created_at timestamp with time zone NOT NULL
);


ALTER TABLE public.signature_contacts OWNER TO postgres;

--
-- TOC entry 231 (class 1259 OID 33063)
-- Name: signature_requests; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.signature_requests (
    id uuid NOT NULL,
    sender_id uuid NOT NULL,
    title character varying(200) NOT NULL,
    document_name character varying(300) NOT NULL,
    status character varying(20) NOT NULL,
    recipients_json jsonb NOT NULL,
    message text,
    due_date timestamp with time zone,
    completed_at timestamp with time zone,
    created_at timestamp with time zone NOT NULL
);


ALTER TABLE public.signature_requests OWNER TO postgres;

--
-- TOC entry 232 (class 1259 OID 33085)
-- Name: signature_templates; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.signature_templates (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    name character varying(200) NOT NULL,
    description character varying(500),
    fields_json jsonb NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


ALTER TABLE public.signature_templates OWNER TO postgres;

--
-- TOC entry 220 (class 1259 OID 24660)
-- Name: tasks; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.tasks (
    id uuid NOT NULL,
    user_id uuid,
    tool_type character varying(50) NOT NULL,
    status character varying(30) NOT NULL,
    input_key character varying(500) NOT NULL,
    output_key character varying(500),
    metadata_json jsonb NOT NULL,
    created_at timestamp with time zone NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    file_size_bytes integer
);


ALTER TABLE public.tasks OWNER TO postgres;

--
-- TOC entry 234 (class 1259 OID 33122)
-- Name: team_members; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.team_members (
    id uuid NOT NULL,
    team_id uuid NOT NULL,
    user_id uuid,
    invited_email character varying(255) NOT NULL,
    role character varying(20) NOT NULL,
    status character varying(20) NOT NULL,
    joined_at timestamp with time zone NOT NULL
);


ALTER TABLE public.team_members OWNER TO postgres;

--
-- TOC entry 226 (class 1259 OID 32966)
-- Name: teams; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.teams (
    id uuid NOT NULL,
    owner_id uuid NOT NULL,
    name character varying(150) NOT NULL,
    description character varying(500),
    plan_tier character varying(30) NOT NULL,
    created_at timestamp with time zone NOT NULL
);


ALTER TABLE public.teams OWNER TO postgres;

--
-- TOC entry 222 (class 1259 OID 24697)
-- Name: usage_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.usage_logs (
    id uuid NOT NULL,
    user_id uuid,
    ip_address character varying(64) NOT NULL,
    tool_type character varying(50) NOT NULL,
    created_at timestamp with time zone NOT NULL,
    file_size_bytes integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.usage_logs OWNER TO postgres;

--
-- TOC entry 225 (class 1259 OID 32943)
-- Name: user_preferences; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_preferences (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    compression_quality character varying(20) NOT NULL,
    ocr_language character varying(10) NOT NULL,
    auto_purge_days integer NOT NULL,
    email_notifications boolean NOT NULL,
    signature_reminder_days integer NOT NULL,
    extra_json jsonb NOT NULL,
    updated_at timestamp with time zone NOT NULL
);


ALTER TABLE public.user_preferences OWNER TO postgres;

--
-- TOC entry 224 (class 1259 OID 32920)
-- Name: user_sessions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_sessions (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    refresh_token_hash character varying(255) NOT NULL,
    ip_address character varying(64) NOT NULL,
    user_agent character varying(512) NOT NULL,
    is_active boolean NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    last_used_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone NOT NULL
);


ALTER TABLE public.user_sessions OWNER TO postgres;

--
-- TOC entry 230 (class 1259 OID 33044)
-- Name: user_signatures; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_signatures (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    sig_type character varying(20) NOT NULL,
    data text NOT NULL,
    name character varying(100),
    is_default boolean NOT NULL,
    created_at timestamp with time zone NOT NULL
);


ALTER TABLE public.user_signatures OWNER TO postgres;

--
-- TOC entry 219 (class 1259 OID 24649)
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id uuid NOT NULL,
    email character varying(255) NOT NULL,
    auth_provider character varying(50) NOT NULL,
    plan_tier character varying(30) NOT NULL,
    created_at timestamp with time zone NOT NULL,
    google_id character varying(255),
    totp_secret character varying(64),
    totp_enabled boolean DEFAULT false NOT NULL,
    preferred_language character varying(10) DEFAULT 'en'::character varying NOT NULL,
    processing_region character varying(30) DEFAULT 'auto'::character varying NOT NULL,
    reset_token character varying(255),
    reset_token_expires timestamp with time zone,
    password_hash character varying(255),
    full_name character varying(150),
    avatar_url character varying(500),
    is_active boolean DEFAULT true NOT NULL,
    is_verified boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now(),
    verification_token character varying(255),
    verification_token_expires timestamp with time zone,
    failed_login_count integer DEFAULT 0 NOT NULL,
    locked_until timestamp with time zone,
    totp_backup_codes jsonb DEFAULT '[]'::jsonb NOT NULL
);


ALTER TABLE public.users OWNER TO postgres;

--
-- TOC entry 221 (class 1259 OID 24680)
-- Name: workflows; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.workflows (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    name character varying(150) NOT NULL,
    steps_jsonb jsonb NOT NULL,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone DEFAULT now()
);


ALTER TABLE public.workflows OWNER TO postgres;

--
-- TOC entry 4839 (class 2606 OID 32996)
-- Name: activity_logs activity_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT activity_logs_pkey PRIMARY KEY (id);


--
-- TOC entry 4844 (class 2606 OID 33014)
-- Name: billing_profiles billing_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.billing_profiles
    ADD CONSTRAINT billing_profiles_pkey PRIMARY KEY (id);


--
-- TOC entry 4846 (class 2606 OID 33016)
-- Name: billing_profiles billing_profiles_user_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.billing_profiles
    ADD CONSTRAINT billing_profiles_user_id_key UNIQUE (user_id);


--
-- TOC entry 4826 (class 2606 OID 24722)
-- Name: document_chunks document_chunks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.document_chunks
    ADD CONSTRAINT document_chunks_pkey PRIMARY KEY (id);


--
-- TOC entry 4848 (class 2606 OID 33036)
-- Name: invoices invoices_invoice_number_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_invoice_number_key UNIQUE (invoice_number);


--
-- TOC entry 4850 (class 2606 OID 33034)
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);


--
-- TOC entry 4866 (class 2606 OID 33115)
-- Name: signature_contacts signature_contacts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.signature_contacts
    ADD CONSTRAINT signature_contacts_pkey PRIMARY KEY (id);


--
-- TOC entry 4860 (class 2606 OID 33076)
-- Name: signature_requests signature_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.signature_requests
    ADD CONSTRAINT signature_requests_pkey PRIMARY KEY (id);


--
-- TOC entry 4863 (class 2606 OID 33097)
-- Name: signature_templates signature_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.signature_templates
    ADD CONSTRAINT signature_templates_pkey PRIMARY KEY (id);


--
-- TOC entry 4819 (class 2606 OID 24673)
-- Name: tasks tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_pkey PRIMARY KEY (id);


--
-- TOC entry 4870 (class 2606 OID 33132)
-- Name: team_members team_members_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.team_members
    ADD CONSTRAINT team_members_pkey PRIMARY KEY (id);


--
-- TOC entry 4837 (class 2606 OID 32977)
-- Name: teams teams_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_pkey PRIMARY KEY (id);


--
-- TOC entry 4824 (class 2606 OID 24705)
-- Name: usage_logs usage_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usage_logs
    ADD CONSTRAINT usage_logs_pkey PRIMARY KEY (id);


--
-- TOC entry 4832 (class 2606 OID 32958)
-- Name: user_preferences user_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_preferences
    ADD CONSTRAINT user_preferences_pkey PRIMARY KEY (id);


--
-- TOC entry 4834 (class 2606 OID 32960)
-- Name: user_preferences user_preferences_user_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_preferences
    ADD CONSTRAINT user_preferences_user_id_key UNIQUE (user_id);


--
-- TOC entry 4830 (class 2606 OID 32935)
-- Name: user_sessions user_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_pkey PRIMARY KEY (id);


--
-- TOC entry 4855 (class 2606 OID 33056)
-- Name: user_signatures user_signatures_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_signatures
    ADD CONSTRAINT user_signatures_pkey PRIMARY KEY (id);


--
-- TOC entry 4812 (class 2606 OID 33146)
-- Name: users users_google_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_google_id_key UNIQUE (google_id);


--
-- TOC entry 4814 (class 2606 OID 24658)
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- TOC entry 4821 (class 2606 OID 24691)
-- Name: workflows workflows_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.workflows
    ADD CONSTRAINT workflows_pkey PRIMARY KEY (id);


--
-- TOC entry 4840 (class 1259 OID 33004)
-- Name: ix_activity_logs_action; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_activity_logs_action ON public.activity_logs USING btree (action);


--
-- TOC entry 4841 (class 1259 OID 33002)
-- Name: ix_activity_logs_created_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_activity_logs_created_at ON public.activity_logs USING btree (created_at);


--
-- TOC entry 4842 (class 1259 OID 33003)
-- Name: ix_activity_logs_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_activity_logs_user_id ON public.activity_logs USING btree (user_id);


--
-- TOC entry 4851 (class 1259 OID 33042)
-- Name: ix_invoices_created_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_invoices_created_at ON public.invoices USING btree (created_at);


--
-- TOC entry 4852 (class 1259 OID 33043)
-- Name: ix_invoices_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_invoices_user_id ON public.invoices USING btree (user_id);


--
-- TOC entry 4864 (class 1259 OID 33121)
-- Name: ix_signature_contacts_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_signature_contacts_user_id ON public.signature_contacts USING btree (user_id);


--
-- TOC entry 4856 (class 1259 OID 33083)
-- Name: ix_signature_requests_created_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_signature_requests_created_at ON public.signature_requests USING btree (created_at);


--
-- TOC entry 4857 (class 1259 OID 33084)
-- Name: ix_signature_requests_sender_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_signature_requests_sender_id ON public.signature_requests USING btree (sender_id);


--
-- TOC entry 4858 (class 1259 OID 33082)
-- Name: ix_signature_requests_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_signature_requests_status ON public.signature_requests USING btree (status);


--
-- TOC entry 4861 (class 1259 OID 33103)
-- Name: ix_signature_templates_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_signature_templates_user_id ON public.signature_templates USING btree (user_id);


--
-- TOC entry 4815 (class 1259 OID 24731)
-- Name: ix_tasks_created_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_tasks_created_at ON public.tasks USING btree (created_at);


--
-- TOC entry 4816 (class 1259 OID 24732)
-- Name: ix_tasks_expires_at; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_tasks_expires_at ON public.tasks USING btree (expires_at);


--
-- TOC entry 4817 (class 1259 OID 24679)
-- Name: ix_tasks_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_tasks_status ON public.tasks USING btree (status);


--
-- TOC entry 4867 (class 1259 OID 33144)
-- Name: ix_team_members_team_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_team_members_team_id ON public.team_members USING btree (team_id);


--
-- TOC entry 4868 (class 1259 OID 33143)
-- Name: ix_team_members_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_team_members_user_id ON public.team_members USING btree (user_id);


--
-- TOC entry 4835 (class 1259 OID 32983)
-- Name: ix_teams_owner_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_teams_owner_id ON public.teams USING btree (owner_id);


--
-- TOC entry 4822 (class 1259 OID 24711)
-- Name: ix_usage_logs_ip_address; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_usage_logs_ip_address ON public.usage_logs USING btree (ip_address);


--
-- TOC entry 4827 (class 1259 OID 32941)
-- Name: ix_user_sessions_refresh_token_hash; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX ix_user_sessions_refresh_token_hash ON public.user_sessions USING btree (refresh_token_hash);


--
-- TOC entry 4828 (class 1259 OID 32942)
-- Name: ix_user_sessions_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_user_sessions_user_id ON public.user_sessions USING btree (user_id);


--
-- TOC entry 4853 (class 1259 OID 33062)
-- Name: ix_user_signatures_user_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_user_signatures_user_id ON public.user_signatures USING btree (user_id);


--
-- TOC entry 4808 (class 1259 OID 24659)
-- Name: ix_users_email; Type: INDEX; Schema: public; Owner: postgres
--

CREATE UNIQUE INDEX ix_users_email ON public.users USING btree (email);


--
-- TOC entry 4809 (class 1259 OID 33155)
-- Name: ix_users_google_id; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_users_google_id ON public.users USING btree (google_id);


--
-- TOC entry 4810 (class 1259 OID 33168)
-- Name: ix_users_verification_token; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX ix_users_verification_token ON public.users USING btree (verification_token);


--
-- TOC entry 4878 (class 2606 OID 32997)
-- Name: activity_logs activity_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.activity_logs
    ADD CONSTRAINT activity_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- TOC entry 4879 (class 2606 OID 33017)
-- Name: billing_profiles billing_profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.billing_profiles
    ADD CONSTRAINT billing_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4874 (class 2606 OID 24723)
-- Name: document_chunks document_chunks_task_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.document_chunks
    ADD CONSTRAINT document_chunks_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;


--
-- TOC entry 4880 (class 2606 OID 33037)
-- Name: invoices invoices_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4884 (class 2606 OID 33116)
-- Name: signature_contacts signature_contacts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.signature_contacts
    ADD CONSTRAINT signature_contacts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4882 (class 2606 OID 33077)
-- Name: signature_requests signature_requests_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.signature_requests
    ADD CONSTRAINT signature_requests_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4883 (class 2606 OID 33098)
-- Name: signature_templates signature_templates_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.signature_templates
    ADD CONSTRAINT signature_templates_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4871 (class 2606 OID 24674)
-- Name: tasks tasks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.tasks
    ADD CONSTRAINT tasks_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- TOC entry 4885 (class 2606 OID 33133)
-- Name: team_members team_members_team_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.team_members
    ADD CONSTRAINT team_members_team_id_fkey FOREIGN KEY (team_id) REFERENCES public.teams(id) ON DELETE CASCADE;


--
-- TOC entry 4886 (class 2606 OID 33138)
-- Name: team_members team_members_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.team_members
    ADD CONSTRAINT team_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- TOC entry 4877 (class 2606 OID 32978)
-- Name: teams teams_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.teams
    ADD CONSTRAINT teams_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4873 (class 2606 OID 24706)
-- Name: usage_logs usage_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.usage_logs
    ADD CONSTRAINT usage_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- TOC entry 4876 (class 2606 OID 32961)
-- Name: user_preferences user_preferences_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_preferences
    ADD CONSTRAINT user_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4875 (class 2606 OID 32936)
-- Name: user_sessions user_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_sessions
    ADD CONSTRAINT user_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4881 (class 2606 OID 33057)
-- Name: user_signatures user_signatures_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_signatures
    ADD CONSTRAINT user_signatures_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 4872 (class 2606 OID 24692)
-- Name: workflows workflows_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.workflows
    ADD CONSTRAINT workflows_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


-- Completed on 2026-12-21 19:52:12

--
-- PostgreSQL database dump complete
--

\unrestrict 7G2jMpil9clHXc0oxSUqBQmlrlf3kxaBclSMwnBOcVVIqERjJcJr9ZvHbCb1wuE

